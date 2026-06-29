import React, { useState, useEffect, useRef, useMemo } from 'react';
import { UnitFC, LW325Pipeline } from '../data';
import * as XLSX from 'xlsx';
import localforage from 'localforage';
import { 
  ArrowLeft, 
  Database,
  Upload,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Trash2,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface PipelineWorkspaceProps {
  onBackToMenu: () => void;
  formatRupiah: (val: number) => string;
  units: UnitFC[];
  visits: any[];
  setVisits: React.Dispatch<React.SetStateAction<any[]>>;
}

export default function PipelineWorkspace({
  onBackToMenu,
  formatRupiah,
  units,
  visits,
  setVisits
}: PipelineWorkspaceProps) {
  const [pipelines, setPipelines] = useState<LW325Pipeline[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUnit, setSelectedUnit] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadPipelines();
  }, []);

  const loadPipelines = async () => {
    setIsLoading(true);
    try {
      const data = await localforage.getItem<LW325Pipeline[]>('lw325_pipelines_db');
      if (data && Array.isArray(data)) {
        setPipelines(data);
      } else {
        // Migration from localstorage if any
        const legacy = localStorage.getItem('lw325_pipelines');
        if (legacy) {
          const legacyData = JSON.parse(legacy);
          await localforage.setItem('lw325_pipelines_db', legacyData);
          setPipelines(legacyData);
          localStorage.removeItem('lw325_pipelines');
        }
      }
    } catch (e) {
      console.error("Failed to load pipelines", e);
    }
    setIsLoading(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const json: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
      
      const mappedData: LW325Pipeline[] = json.map((row: any, index) => {
        // Map common column names from LW325
        const nama = row['NAMA NASABAH'] || row['NAMA'] || row['Nama Nasabah'] || row['NAMA_NASABAH'] || '';
        const norek = row['NOMOR REKENING'] || row['NO REK'] || row['NO. REKENING'] || row['REKENING'] || '';
        const unit = row['UNIT KERJA'] || row['UNIT'] || row['Unit Kerja'] || '';
        const sisaPokok = row['SISA POKOK'] || row['BAKI DEBET'] || row['OUTSTANDING'] || row['OS'] || row['Sisa Pokok'] || 0;
        const sisaBunga = row['SISA BUNGA'] || row['BUNGA'] || 0;
        const alihTagih = row['SALDO ALIH TAGIH'] || row['ALIH TAGIH'] || 0;
        const alamat = row['ALAMAT'] || row['ALAMAT RUMAH'] || row['Alamat'] || '';
        
        return {
          id: `PL-${Date.now()}-${index}`,
          namaDebitur: String(nama).trim() || `Debitur ${index+1}`,
          nomorRekening: String(norek).trim() || '-',
          unitKelolaan: String(unit).trim() || '-',
          sisaPokok: Number(sisaPokok) || 0,
          sisaBunga: Number(sisaBunga) || 0,
          saldoAlihTagih: Number(alihTagih) || 0,
          alamatRumah: String(alamat).trim(),
          uploadedAt: 'Manual Upload',
          tanggal: new Date().toISOString()
        };
      });
      
      // Filter out empty rows just in case
      const validData = mappedData.filter(d => d.namaDebitur !== '-' && d.namaDebitur !== '');
      
      await localforage.setItem('lw325_pipelines_db', validData);
      
      const totalOS = validData.reduce((sum, item) => sum + (item.sisaPokok || 0), 0);
      localStorage.setItem('lw325_stats', JSON.stringify({
        totalCount: validData.length,
        totalOS: totalOS,
        dataMonth: "Juni",
        uploadedAt: "Manual Upload"
      }));
      
      setPipelines(validData);
      setCurrentPage(1);
      
    } catch (error) {
      console.error("Error parsing Excel file:", error);
      alert("Gagal memproses file Excel. Pastikan format sesuai.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleClearData = async () => {
    if (window.confirm("Apakah Anda yakin ingin menghapus semua data pipeline ini?")) {
      await localforage.removeItem('lw325_pipelines_db');
      localStorage.removeItem('lw325_stats');
      setPipelines([]);
      setCurrentPage(1);
    }
  };
  
  const uniqueUnits = useMemo(() => {
    const unitsSet = new Set(pipelines.map(p => p.unitKelolaan).filter(u => u !== '-'));
    return Array.from(unitsSet).sort();
  }, [pipelines]);

  const filteredPipelines = useMemo(() => {
    let filtered = pipelines;
    
    if (selectedUnit !== 'all') {
      filtered = filtered.filter(p => p.unitKelolaan === selectedUnit);
    }
    
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = filtered.filter(p => 
        p.namaDebitur.toLowerCase().includes(lower) || 
        p.nomorRekening.toLowerCase().includes(lower) ||
        p.unitKelolaan.toLowerCase().includes(lower)
      );
    }
    
    return filtered;
  }, [pipelines, searchTerm, selectedUnit]);
  
  const totalPages = Math.ceil(filteredPipelines.length / itemsPerPage);
  const paginatedPipelines = filteredPipelines.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const totalOutstanding = useMemo(() => {
    return filteredPipelines.reduce((sum, item) => sum + (item.sisaPokok || 0), 0);
  }, [filteredPipelines]);

  return (
    <div className="bg-[#003B73] min-h-screen p-4 sm:p-6 lg:p-8 font-sans pb-24 text-white">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBackToMenu}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wider flex items-center gap-2">
              <Database className="w-6 h-6 text-orange-400" />
              Arsip Pipeline LW325
            </h1>
            <p className="text-blue-200 text-xs sm:text-sm mt-1 max-w-xl">
              Integrasi data pipeline nasabah berdasarkan file excel LW325 tanpa batasan ukuran file.
            </p>
          </div>
        </div>
        
        <div className="flex gap-2">
          {pipelines.length > 0 && (
            <button 
              onClick={handleClearData}
              className="px-4 py-2 bg-red-500/20 hover:bg-red-500/40 text-red-100 font-bold rounded-xl transition-colors uppercase text-[10px] tracking-wider flex items-center gap-2 border border-red-500/30"
            >
              <Trash2 className="w-4 h-4" />
              Hapus Data
            </button>
          )}
          
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            accept=".xlsx, .xls, .csv" 
            className="hidden" 
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="px-4 py-2 bg-[#F7941D] hover:bg-orange-600 text-white font-bold rounded-xl transition-colors uppercase text-[10px] tracking-wider flex items-center gap-2"
          >
            {isUploading ? (
              <div className="animate-spin w-4 h-4 border-2 border-white/30 border-t-white rounded-full" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            {isUploading ? 'Memproses...' : 'Upload Excel'}
          </button>
        </div>
      </header>

      {isLoading ? (
        <div className="bg-white/5 border border-white/10 rounded-3xl p-12 flex flex-col items-center justify-center min-h-[400px]">
          <div className="animate-spin w-10 h-10 border-4 border-white/20 border-t-orange-400 rounded-full mb-4" />
          <p className="text-blue-200">Memuat data pipeline...</p>
        </div>
      ) : pipelines.length === 0 ? (
        <div className="bg-white/5 border border-white/10 rounded-3xl p-8 sm:p-12 flex flex-col items-center justify-center min-h-[400px] text-center">
          <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
            <FileSpreadsheet className="w-10 h-10 text-orange-400" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">Belum Ada Data LW325</h2>
          <p className="text-blue-200 text-sm max-w-md mb-8">
            Upload file Excel LW325 untuk mulai mengelola pipeline nasabah. Sistem mendukung file besar dan akan menyimpannya dengan aman di dalam browser.
          </p>
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="px-6 py-3 bg-[#F7941D] hover:bg-orange-600 text-white font-bold rounded-2xl transition-colors uppercase text-sm tracking-wider flex items-center gap-2"
          >
            <Upload className="w-5 h-5" />
            Pilih File Excel
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Controls & Stats Row */}
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 grid grid-cols-2 gap-4">
              <div className="bg-white/5 border border-white/10 p-4 rounded-2xl flex flex-col justify-center">
                <span className="text-[10px] font-bold text-blue-200 uppercase tracking-wide mb-1">Total Debitur</span>
                <span className="text-xl font-black text-white font-mono">{filteredPipelines.length.toLocaleString('id-ID')}</span>
              </div>
              <div className="bg-white/5 border border-white/10 p-4 rounded-2xl flex flex-col justify-center">
                <span className="text-[10px] font-bold text-blue-200 uppercase tracking-wide mb-1">Total Outstanding</span>
                <span className="text-lg font-black text-orange-400 font-mono">{formatRupiah(totalOutstanding)}</span>
              </div>
            </div>
            
            <div className="lg:w-72 bg-white/5 border border-white/10 p-4 rounded-2xl flex flex-col justify-center">
              <span className="text-[10px] font-bold text-blue-200 uppercase tracking-wide mb-2">Filter Unit Kerja</span>
              <select
                value={selectedUnit}
                onChange={(e) => {
                  setSelectedUnit(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full bg-white/10 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-400 appearance-none"
              >
                <option value="all" className="bg-[#003B73]">Semua Unit</option>
                {uniqueUnits.map(u => (
                  <option key={u} value={u} className="bg-[#003B73]">{u}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Table Area */}
          <div className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-white/10 flex flex-col sm:flex-row justify-between items-center gap-4">
              <h3 className="font-bold text-white">Daftar Nasabah</h3>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                <input
                  type="text"
                  placeholder="Cari nama, rekening..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-orange-400"
                />
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-white/5 text-[10px] uppercase tracking-wider text-blue-200">
                  <tr>
                    <th className="px-6 py-4 font-bold">Nasabah & Rekening</th>
                    <th className="px-6 py-4 font-bold">Unit Kerja & FC</th>
                    <th className="px-6 py-4 font-bold text-right">Sisa Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {paginatedPipelines.map(p => {
                    const matchedUnit = units.find(u => u.name.toLowerCase() === p.unitKelolaan.toLowerCase());
                    const fcName = matchedUnit ? matchedUnit.fcName : 'Tidak diketahui';

                    return (
                      <tr key={p.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-white mb-1">{p.namaDebitur}</div>
                          <div className="font-mono text-orange-300 text-xs mb-1">{p.nomorRekening}</div>
                          <div className="text-[10px] text-blue-300/70 truncate max-w-[250px]">
                            {p.alamatRumah || 'Alamat tidak tersedia'}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-bold text-white mb-1">{p.unitKelolaan}</div>
                          <div className="text-xs text-blue-200 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
                            {fcName}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="text-sm font-bold text-white mb-1">{formatRupiah(p.sisaPokok)}</div>
                          <div className="text-[10px] text-blue-200 flex justify-end gap-3">
                            <span title="Sisa Bunga">Bunga: <span className="font-mono text-orange-200">{formatRupiah(p.sisaBunga)}</span></span>
                            <span title="Saldo Alih Tagih">Alih Tagih: <span className="font-mono text-orange-200">{formatRupiah(p.saldoAlihTagih)}</span></span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {paginatedPipelines.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-6 py-12 text-center text-blue-200/50">
                        Tidak ada data yang sesuai pencarian.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="p-4 border-t border-white/10 flex items-center justify-between">
                <span className="text-[10px] text-blue-200 font-bold uppercase tracking-wider">
                  Halaman {currentPage} dari {totalPages}
                </span>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5 text-white" />
                  </button>
                  <button 
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="w-5 h-5 text-white" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
