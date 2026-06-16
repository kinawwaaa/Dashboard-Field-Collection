import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Database, 
  UploadCloud, 
  Clipboard, 
  Search, 
  Building2, 
  DollarSign, 
  ArrowLeft,
  Trash2,
  CheckCircle,
  AlertCircle,
  FileSpreadsheet,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { LW325Pipeline, defaultLW325Data } from '../data';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import * as XLSX from 'xlsx';

interface PipelineWorkspaceProps {
  onBackToMenu: () => void;
  formatRupiah: (val: number) => string;
}

export default function PipelineWorkspace({ onBackToMenu, formatRupiah }: PipelineWorkspaceProps) {
  const [pipelines, setPipelines] = useState<LW325Pipeline[]>(() => {
    const cached = localStorage.getItem("lw325_pipelines");
    return cached ? JSON.parse(cached) : [];
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<string>(() => {
    return localStorage.getItem("lw325_selectedUnitFilter") || 'all';
  });
  const [uploadedAt, setUploadedAt] = useState<string>('');
  const [dataMonth, setDataMonth] = useState<string>(() => {
    return localStorage.getItem("lw325_dataMonth") || 'Juli';
  });
  const [isCastingPaste, setIsCastingPaste] = useState<boolean>(false);
  const [pasteText, setPasteText] = useState<string>('');
  const [uploadStatus, setUploadStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  useEffect(() => {
    localStorage.setItem("lw325_selectedUnitFilter", selectedUnitFilter);
  }, [selectedUnitFilter]);

  // Subscribe to real-time latest pipeline doc
  useEffect(() => {
    const docRef = doc(db, "lw325_pipelines", "latest");
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data && Array.isArray(data.data)) {
          setPipelines(data.data);
          setUploadedAt(data.uploadedAt || '');
          setDataMonth(data.dataMonth || 'Juli');
          localStorage.setItem("lw325_pipelines", JSON.stringify(data.data));
          localStorage.setItem("lw325_dataMonth", data.dataMonth || 'Juli');
        } else {
          setPipelines(defaultLW325Data);
          setUploadedAt('Sistem Bawaan');
          setDataMonth('Juli');
          localStorage.setItem("lw325_pipelines", JSON.stringify(defaultLW325Data));
        }
      } else {
        // Seed Firestore if document doesn't exist yet
        setPipelines(defaultLW325Data);
        setUploadedAt('Sistem Bawaan');
        setDataMonth('Juli');
        localStorage.setItem("lw325_pipelines", JSON.stringify(defaultLW325Data));
      }
      setLoading(false);
    }, (error) => {
      console.error("Firestore loading error on pipeline:", error);
      const cached = localStorage.getItem("lw325_pipelines");
      if (cached) {
        setPipelines(JSON.parse(cached));
      } else {
        setPipelines(defaultLW325Data);
      }
      setUploadedAt('Sistem Bawaan (Offline)');
      setLoading(false);
      handleFirestoreError(error, OperationType.GET, "lw325_pipelines/latest");
    });

    return () => unsubscribe();
  }, []);

  // Set the month manually and persist to Firestore
  const handleUpdateMonth = async (selectedMonth: string) => {
    setDataMonth(selectedMonth);
    try {
      const docRef = doc(db, "lw325_pipelines", "latest");
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const currentData = docSnap.data();
        await setDoc(docRef, {
          ...currentData,
          dataMonth: selectedMonth
        });
      } else {
        await setDoc(docRef, {
          data: defaultLW325Data,
          uploadedAt: 'Sistem Bawaan',
          dataMonth: selectedMonth
        });
      }
    } catch (e) {
      console.error("Gagal mengupdate bulan data:", e);
      handleFirestoreError(e, OperationType.WRITE, "lw325_pipelines/latest");
    }
  };

  const handleClearPipelineData = async () => {
    if (!window.confirm("Apakah Anda yakin ingin mengosongkan seluruh data pipeline LW325?")) {
      return;
    }
    try {
      const docRef = doc(db, "lw325_pipelines", "latest");
      await setDoc(docRef, {
        data: [],
        uploadedAt: "Dikosongkan oleh pengguna",
        dataMonth: dataMonth
      }).catch(e => handleFirestoreError(e, OperationType.WRITE, "lw325_pipelines/latest"));
      setPipelines([]);
      localStorage.setItem("lw325_pipelines", JSON.stringify([]));
      setUploadStatus({
        type: 'success',
        message: "Seluruh data pipeline berhasil dikosongkan!"
      });
      setTimeout(() => setUploadStatus(null), 6000);
    } catch (e) {
      console.error("Gagal mengosongkan pipeline data:", e);
      setUploadStatus({
        type: 'error',
        message: "Gagal menghapus data dari server."
      });
    }
  };

  // Save parsed list to Firestore
  const savePipelineData = async (dataList: LW325Pipeline[], sourceName: string) => {
    try {
      const nowStr = new Date().toLocaleString('id-ID', { 
        dateStyle: 'medium', 
        timeStyle: 'short' 
      });
      const docRef = doc(db, "lw325_pipelines", "latest");
      
      // Auto-detect month from file name if possible
      let detectedMonth = dataMonth;
      const lowerSource = sourceName.toLowerCase();
      const monthsIndo = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"];
      const matchedIdx = monthsIndo.findIndex(m => lowerSource.includes(m));
      if (matchedIdx !== -1) {
        detectedMonth = monthsIndo[matchedIdx].charAt(0).toUpperCase() + monthsIndo[matchedIdx].slice(1);
      } else {
        const monthsShort = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
        const matchedShortIdx = monthsShort.findIndex(m => lowerSource.includes(m));
        if (matchedShortIdx !== -1) {
          detectedMonth = monthsIndo[matchedShortIdx].charAt(0).toUpperCase() + monthsIndo[matchedShortIdx].slice(1);
        }
      }

      await setDoc(docRef, {
        data: dataList,
        uploadedAt: `${nowStr} via ${sourceName}`,
        dataMonth: detectedMonth
      }).catch(e => handleFirestoreError(e, OperationType.WRITE, "lw325_pipelines/latest"));
      setDataMonth(detectedMonth);
      setUploadStatus({
        type: 'success',
        message: `Berhasil mengimpor ${dataList.length} nasabah ke pipeline LW325!`
      });
      setTimeout(() => setUploadStatus(null), 6000);
    } catch (err) {
      console.error("Error saving pipelines", err);
      setUploadStatus({
        type: 'error',
        message: "Gagal menyimpan data ke Firestore Database. Silakan coba lagi."
      });
    }
  };

  // Excel parsing logic
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const data = event.target?.result;
      if (!data) return;

      try {
        // Read file contents as binary/array buffer
        const workbook = XLSX.read(data, { type: 'array' });
        // Get first sheet
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        
        // Convert to JSON array of objects
        const jsonRows = XLSX.utils.sheet_to_json<any>(sheet, { defval: "" });

        if (jsonRows.length === 0) {
          throw new Error("Berkas Excel kosong atau tidak memiliki baris data.");
        }

        // Try finding appropriate column key equivalents from first row
        const firstRow = jsonRows[0];
        
        const nameKey = Object.keys(firstRow).find(k => {
          const lower = k.toLowerCase().trim();
          return lower.includes('nama') || lower.includes('nasabah') || lower.includes('customer') || lower.includes('debtor') || lower.includes('debitur');
        });
        
        const accKey = Object.keys(firstRow).find(k => {
          const lower = k.toLowerCase().trim();
          return lower.includes('rekening') || lower.includes('rek') || lower.includes('account') || lower.includes('norek');
        });

        const unitKey = Object.keys(firstRow).find(k => {
          const lower = k.toLowerCase().trim();
          return lower.includes('unit') || lower.includes('kelolaan') || lower.includes('cabang') || lower.includes('branch');
        });

        const osKey = Object.keys(firstRow).find(k => {
          const lower = k.toLowerCase().trim();
          return lower.includes('os') || lower.includes('outstanding') || lower.includes('baki') || lower.includes('debet') || lower.includes('rupiah') || lower.includes('nominal');
        });

        const addrKey = Object.keys(firstRow).find(k => {
          const lower = k.toLowerCase().trim();
          return lower.includes('alamat') || lower.includes('rumah') || lower.includes('address');
        });

        if (!nameKey) {
          throw new Error("Kolom nama nasabah tidak terdeteksi di berkas Excel. Pastikan berkas memiliki baris header yang jelas.");
        }

        const records: LW325Pipeline[] = jsonRows.map((row: any, i: number) => {
          const nameVal = row[nameKey] || "Nasabah Tanpa Nama";
          const accVal = accKey ? String(row[accKey]) : `4348-01-${Math.floor(100000 + Math.random() * 900000)}-53-1`;
          const unitVal = unitKey ? String(row[unitKey]) : "BRI Unit Babakancikao";
          
          let osVal = 25000000;
          if (osKey) {
            const rawOs = row[osKey];
            if (typeof rawOs === 'number') {
              osVal = rawOs;
            } else {
              const osStr = String(rawOs).replace(/[^0-9]/g, '');
              osVal = parseInt(osStr, 10) || 25000000;
            }
          }

          const addrVal = addrKey ? String(row[addrKey]) : "Alamat Purwakarta";

          return {
            id: `lw-excel-${Date.now()}-${i}`,
            namaNasabah: nameVal,
            nomorRekening: accVal,
            unitKelolaan: unitVal,
            os: osVal,
            alamatRumah: addrVal
          };
        });

        if (records.length > 0) {
          savePipelineData(records, file.name);
        } else {
          throw new Error("Tidak ada data valid yang berhasil diimpor.");
        }

      } catch (err: any) {
        setUploadStatus({
          type: 'error',
          message: err.message || "Gagal mengurai file Excel. Pastikan berkas berupa tabel yang memiliki header kolom."
        });
        setTimeout(() => setUploadStatus(null), 6000);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Copypaste text parser (tab-separated cell layout from spreadsheets)
  const handleProcessPaste = () => {
    if (!pasteText.trim()) return;

    try {
      const rows = pasteText.split(/\r?\n/).filter(r => r.trim() !== '');
      if (rows.length === 0) return;

      const records: LW325Pipeline[] = [];
      
      rows.forEach((row, idx) => {
        // Excel columns are separated by Tab (\t)
        const cols = row.split('\t').map(c => c.trim());
        if (cols.length < 2) return;

        // Try mapping or direct index if length matches
        let nameVal = cols[0] || "";
        let accVal = cols[1] || "";
        let unitVal = cols[2] || "BRI Unit Babakancikao";
        let osVal = 25000000;
        let addrVal = cols[4] || cols[cols.length - 1] || "Alamat Purwakarta";

        // Try parsing OS on the columns
        for (let i = 1; i < cols.length; i++) {
          const val = cols[i].replace(/[^0-9]/g, '');
          const num = parseInt(val, 10);
          if (num > 100000 && num < 10000000000) {
            osVal = num;
            // Shift unit and account appropriately
            if (i === 3) {
              unitVal = cols[2] || unitVal;
              accVal = cols[1] || accVal;
            } else if (i === 2) {
              accVal = cols[1] || accVal;
            }
            break;
          }
        }

        if (nameVal) {
          records.push({
            id: `lw-paste-${Date.now()}-${idx}`,
            namaNasabah: nameVal,
            nomorRekening: accVal || `4348-01-002345-51-1`,
            unitKelolaan: unitVal,
            os: osVal,
            alamatRumah: addrVal
          });
        }
      });

      if (records.length > 0) {
        savePipelineData(records, "Salin-Tempel Spreadsheet");
        setPasteText('');
        setIsCastingPaste(false);
      } else {
        throw new Error("Gagal mengurai teks yang ditempel. Harap salin baris sel lengkap dari Excel/Google Sheets.");
      }
    } catch (err: any) {
      setUploadStatus({
        type: 'error',
        message: err.message || "Gagal memproses teks yang disalin."
      });
      setTimeout(() => setUploadStatus(null), 6000);
    }
  };

  // Compute unique unit kelolaan for filters
  const uniqueUnits = React.useMemo(() => {
    const list = new Set<string>();
    pipelines.forEach(p => {
      if (p.unitKelolaan) list.add(p.unitKelolaan);
    });
    return Array.from(list).sort();
  }, [pipelines]);

  // Apply filters and searches
  const filteredPipelines = React.useMemo(() => {
    return pipelines.filter(p => {
      const matchesSearch = 
        p.namaNasabah.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.nomorRekening.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.alamatRumah.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesUnit = selectedUnitFilter === 'all' || p.unitKelolaan === selectedUnitFilter;

      return matchesSearch && matchesUnit;
    });
  }, [pipelines, searchQuery, selectedUnitFilter]);

  // Statistics
  const totalOutstanding = React.useMemo(() => {
    return filteredPipelines.reduce((sum, p) => sum + p.os, 0);
  }, [filteredPipelines]);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.99 }}
      className="space-y-6 max-w-6xl mx-auto w-full"
    >
      {/* Header controls & Quick stats */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <button 
          onClick={onBackToMenu}
          className="inline-flex items-center space-x-2 text-xs font-bold text-[#00529C] hover:text-blue-800 transition-colors bg-white px-4 py-3 rounded-xl border border-slate-200 cursor-pointer shadow-sm uppercase tracking-wider font-sans"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Menu Utama</span>
        </button>

        <div className="flex items-center gap-3 w-full md:w-auto flex-wrap sm:flex-nowrap">
          {/* File Upload Trigger */}
          <label className="text-white bg-[#00529C] hover:bg-blue-800 border border-blue-700 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-xs cursor-pointer text-center flex-1 md:flex-initial justify-center transition-all select-none">
            <UploadCloud className="w-4 h-4 text-[#F7941D]" />
            <span>Unggah LW325</span>
            <input 
              type="file" 
              accept=".xls,.xlsx" 
              onChange={handleFileUpload} 
              className="hidden" 
            />
          </label>

          {/* Copy-Paste Trigger */}
          <button
            onClick={() => setIsCastingPaste(!isCastingPaste)}
            className="text-slate-800 bg-white hover:bg-slate-50 border border-slate-250 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-xs cursor-pointer text-center flex-1 md:flex-initial justify-center transition-all font-semibold"
          >
            <Clipboard className="w-4 h-4 text-slate-500" />
            <span>Salin-Tempel</span>
          </button>

          {/* Clear Trigger */}
          {pipelines.length > 0 && (
            <button
              onClick={handleClearPipelineData}
              className="text-white bg-rose-600 hover:bg-rose-700 border border-rose-700 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-xs cursor-pointer text-center flex-1 md:flex-initial justify-center transition-all font-semibold"
            >
              <Trash2 className="w-4 h-4 text-white" />
              <span>Kosongkan</span>
            </button>
          )}
        </div>
      </div>

      {/* Alert status toasts */}
      <AnimatePresence>
        {uploadStatus && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`p-4 rounded-2xl shadow-sm text-xs flex items-center gap-3 font-sans border border-l-4 ${
              uploadStatus.type === 'success' 
                ? 'bg-emerald-50 border-emerald-250 border-l-emerald-500 text-emerald-950' 
                : 'bg-rose-50 border-rose-250 border-l-rose-500 text-rose-950'
            }`}
          >
            {uploadStatus.type === 'success' ? (
              <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
            )}
            <div className="flex-1">
              <strong className="font-bold">{uploadStatus.type === 'success' ? 'Sukses!' : 'Gagal!'}</strong> {uploadStatus.message}
            </div>
            <button onClick={() => setUploadStatus(null)} className="font-bold text-slate-400 hover:text-slate-700">×</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Excel Copypaste drawer box */}
      <AnimatePresence>
        {isCastingPaste && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-white rounded-3xl border border-slate-205 shadow-sm p-6 overflow-hidden space-y-4"
          >
            <div>
              <h4 className="text-sm font-black text-slate-900 uppercase tracking-wide flex items-center gap-2">
                <Clipboard className="w-4 h-4 text-[#00529C]" />
                Salin-Tempel Baris Sel dari Excel/Google Sheets (BRISIM)
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Arahkan kursor ke Microsoft Excel, salin sel data (kolom Nama, Rekening, Unit, OS, Alamat), lalu tempelkan ke dalam kotak teks di bawah ini. Parser pintar kami akan mengisolasi kolom secara otomatis.
              </p>
            </div>

            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Tempelkan baris data di sini (gunakan Ctrl+V atau double-tap lalu paste)..."
              rows={5}
              className="w-full p-4 border border-slate-200 bg-slate-50 rounded-2xl text-xs font-mono focus:bg-white focus:ring-2 focus:ring-[#00529C] focus:outline-none"
            />

            <div className="flex justify-end gap-3.5">
              <button 
                onClick={() => setIsCastingPaste(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-50 uppercase tracking-wider cursor-pointer"
              >
                Batal
              </button>
              <button 
                onClick={handleProcessPaste}
                className="px-4 py-2 bg-[#00529C] hover:bg-blue-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer shadow-xs inline-flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4 text-[#F7941D]" />
                Proses Tempel Data
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main content layout: Sidebar Filters & Table panel */}
      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center shadow-sm">
          <RefreshCw className="w-8 h-8 text-[#00529C] animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-500 font-semibold uppercase tracking-wider">Menghubungkan ke server cloud...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left panel: Info & Filters */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Banner info */}
            <div className="bg-gradient-to-br from-[#00529C] to-[#0a6bc0] text-white p-6 rounded-3xl border border-white/10 shadow-sm space-y-5 relative overflow-hidden">
              <div className="absolute top-[-20%] right-[-10%] w-[120px] h-[120px] bg-white/5 rounded-full blur-xl pointer-events-none" />
              
              <div className="space-y-1.5 flex justify-between items-center">
                <span className="text-[10px] bg-[#F7941D] text-white font-extrabold uppercase px-2.5 py-1 rounded-md tracking-wider">
                  LW325 PIPELINE
                </span>
                <span className="text-[9px] text-blue-200" title={`Diunggah: ${uploadedAt}`}>
                  Aktif
                </span>
              </div>

              <div className="bg-white/10 border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-blue-200">Bulan Data LW325:</span>
                  <select
                    value={dataMonth}
                    onChange={(e) => handleUpdateMonth(e.target.value)}
                    className="bg-[#003B73] border border-white/20 hover:border-white/40 text-white rounded-lg px-2 py-0.5 text-xs font-bold focus:ring-1 focus:ring-[#F7941D] focus:outline-none cursor-pointer"
                  >
                    {["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"].map((m) => (
                      <option key={m} value={m} className="text-slate-950 font-medium bg-white">
                        Bulan {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="border-t border-white/10 pt-2 flex justify-between items-center text-xs font-sans">
                  <span className="text-blue-200">Total Outstanding (OS):</span>
                  <span className="font-bold text-white font-mono text-sm">
                    {formatRupiah(totalOutstanding)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs font-sans">
                  <span className="text-blue-200">Jumlah Debitur:</span>
                  <span className="font-bold text-white">
                    {filteredPipelines.length} Nasabah
                  </span>
                </div>
              </div>
            </div>

            {/* Sidebar filter controls */}
            <div className="bg-white p-6 rounded-3xl border border-slate-205 shadow-sm space-y-4">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#00529C]" />
                Filter & Pencarian
              </h4>
              
              <div className="space-y-3">
                {/* Search query input */}
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider font-extrabold">Cari data:</span>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input 
                      type="text"
                      placeholder="Cari nama, rekening, atau alamat..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl text-xs font-semibold focus:ring-2 focus:ring-[#00529C] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Saringan Unit Kelolaan dropdown */}
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider font-extrabold">Unit Kelolaan:</span>
                  <select
                    value={selectedUnitFilter}
                    onChange={(e) => setSelectedUnitFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl text-xs font-bold focus:ring-2 focus:ring-[#00529C] focus:outline-none cursor-pointer"
                  >
                    <option value="all">Semua Unit ({pipelines.length} Nasabah)</option>
                    {uniqueUnits.map(unitName => {
                      const count = pipelines.filter(p => p.unitKelolaan === unitName).length;
                      return (
                        <option key={unitName} value={unitName}>
                          🏢 {unitName.replace("BRI Unit ", "")} ({count} Nasabah)
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

            </div>

          </div>

          {/* Right panel: Main Pipeline Table */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-205 shadow-sm overflow-hidden flex flex-col">
            {/* Table title info */}
            <div className="bg-slate-50 px-6 py-4 flex justify-between items-center border-b border-slate-200 text-[10px] text-slate-550 font-extrabold uppercase tracking-wider">
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2 w-2 rounded-full bg-[#00529C] inline-block animate-pulse"></span>
                Daftar Pelacakan BRISIM LW325
              </span>
              <span>
                {filteredPipelines.length} Nasabah dari {pipelines.length} Total Data
              </span>
            </div>

            {/* Scrollable table container */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-200 text-[10.5px] font-extrabold text-slate-500 uppercase tracking-wider">
                    <th className="px-5 py-4 font-black">No</th>
                    <th className="px-5 py-4 font-black">Nama Nasabah & Rekening</th>
                    <th className="px-5 py-4 font-black">Unit Kelolaan</th>
                    <th className="px-5 py-4 font-black text-right">Outstanding (OS)</th>
                    <th className="px-5 py-4 font-black">Alamat Rumah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredPipelines.length > 0 ? (
                    filteredPipelines.map((p, idx) => (
                      <tr key={p.id} className="hover:bg-slate-50 transition-colors group">
                        <td className="px-5 py-4 font-bold text-slate-400 text-center w-12 font-mono">
                          {idx + 1}
                        </td>
                        <td className="px-5 py-4 space-y-1">
                          <p className="font-extrabold text-slate-800 uppercase tracking-wide group-hover:text-[#00529C] transition-colors">
                            {p.namaNasabah}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono" title="Nomor Rekening">
                            {p.nomorRekening}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-[10px] bg-slate-100 font-extrabold px-2.5 py-1 rounded-lg text-slate-700 uppercase tracking-wider inline-block">
                            🏢 {p.unitKelolaan.replace("BRI Unit ", "")}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right font-mono font-extrabold text-[#00529C] text-sm">
                          {formatRupiah(p.os)}
                        </td>
                        <td className="px-5 py-4 text-slate-700 text-[11px] leading-relaxed min-w-[200px] whitespace-normal hover:text-slate-950" title={p.alamatRumah}>
                          {p.alamatRumah}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-5 py-12 text-center text-slate-400 font-medium">
                        <AlertCircle className="w-8 h-8 text-amber-500 mx-auto mb-2 animate-bounce" />
                        <span>Tidak ditemukan data pipeline yang cocok dengan filter pencarian.</span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer summary */}
            <div className="bg-[#00529C]/5 border-t border-slate-200 px-6 py-4 flex flex-col sm:flex-row justify-between items-center text-[10.5px] font-extrabold uppercase tracking-wider text-center gap-1">
              <span className="text-slate-500">Maksimum data: Tanpa Batas</span>
              <span className="text-[#00529C]">
                Total OS Tersaring: {formatRupiah(totalOutstanding)}
              </span>
            </div>

          </div>

        </div>
      )}

    </motion.div>
  );
}
