import React from 'react';
import { motion } from 'motion/react';
import { 
  Database,
  ClipboardList, 
  Trophy, 
  ChevronRight, 
  ArrowLeft,
  Briefcase,
  Layers,
  Sparkles,
  Users,
  Target
} from 'lucide-react';

interface WorkspaceMenuProps {
  onSelectView: (view: 'pipeline-lw325' | 'unit-visits' | 'rka-target' | 'ranking-fc' | 'unit-list') => void;
  onBackToLanding: () => void;
}

export default function WorkspaceMenu({ onSelectView, onBackToLanding }: WorkspaceMenuProps) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-5xl mx-auto w-full"
    >
      {/* Header controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <button 
          onClick={onBackToLanding}
          className="inline-flex items-center space-x-2 text-xs font-bold text-[#00529C] hover:text-blue-800 transition-colors bg-white px-4 py-3 rounded-xl border border-slate-200 cursor-pointer shadow-sm uppercase tracking-wider font-sans"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Beranda Utama</span>
        </button>

        <div className="flex items-center space-x-2 text-[10px] font-extrabold uppercase bg-[#00529C]/10 text-[#00529C] border border-blue-200 px-3 py-1 rounded-full">
          <span className="h-2 w-2 rounded-full bg-[#F7941D] animate-pulse"></span>
          <span>Sistem Kerja Terintegrasi</span>
        </div>
      </div>

      {/* Main Title Section */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-sm overflow-hidden relative">
        <div className="absolute top-0 right-0 w-[200px] h-[200px] bg-blue-50 rounded-full blur-3xl pointer-events-none -z-10" />
        <div className="space-y-1.5 z-10">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight leading-none flex items-center gap-2">
            <Layers className="w-6 h-6 text-[#00529C]" />
            Ruang Kerja Field Collection
          </h2>
          <p className="text-slate-550 text-xs sm:text-sm">
            Pilih instrumen monitoring untuk melihat saringan pipeline nasabah, rencana kunjungan petugas, atau prestasi kinerja perolehan setoran harian.
          </p>
        </div>
        <div className="bg-[#00529C] text-white px-4 py-2.5 rounded-2xl border border-blue-700 text-xs font-bold tracking-wide flex items-center gap-2 shadow-xs shrink-0 self-stretch sm:self-auto justify-center">
          <Briefcase className="w-4 h-4 text-[#F7941D]" />
          <span>PORTAL FC 2026</span>
        </div>
      </div>

      {/* The Interactive Boxes (Main Request) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        
        {/* Card 1: Pipeline BO Purwakarta */}
        <motion.div
          whileHover={{ y: -6, scale: 1.02 }}
          transition={{ duration: 0.2 }}
          onClick={() => onSelectView('pipeline-lw325')}
          className="bg-white hover:bg-slate-50/50 rounded-3xl border border-slate-205 shadow-sm p-6 cursor-pointer flex flex-col justify-between group transition-all min-h-[280px] relative overflow-hidden"
        >
          <div className="space-y-6">
            {/* Box Header Icon */}
            <div className="flex justify-between items-start">
              <div className="bg-blue-50 p-3.5 rounded-2xl border border-blue-100 text-[#00529C] group-hover:bg-[#00529C] group-hover:text-white group-hover:border-blue-600 transition-colors">
                <Database className="w-6 h-6" />
              </div>
              <span className="text-[9px] bg-orange-100 text-orange-900 border border-orange-200 uppercase font-black px-2 py-0.5 rounded-lg tracking-wider">
                BRISIM LW325
              </span>
            </div>

            {/* Box Titles */}
            <div className="space-y-2">
              <h3 className="text-base font-black text-slate-900 group-hover:text-[#00529C] uppercase tracking-wide transition-colors">
                Pipeline BO Purwakarta
              </h3>
              <p className="text-slate-500 text-xs font-normal leading-relaxed">
                Tarik saringan pipeline dari file LW325 BRISIM. Petugas bisa upload file LW325 mandiri, memantau nama nasabah, nomor rekening, outstanding (OS), serta alamat pendukung.
              </p>
            </div>
          </div>

          {/* Action indicator */}
          <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-black text-[#00529C] uppercase tracking-wider group-hover:translate-x-1 transition-transform">
            <span>Buka Pipeline Kerja</span>
            <ChevronRight className="w-4 h-4 text-[#F7941D]" />
          </div>
        </motion.div>
        
        {/* Card 2: Activities */}
        <motion.div
          whileHover={{ y: -6, scale: 1.02 }}
          transition={{ duration: 0.2 }}
          onClick={() => onSelectView('unit-visits')}
          className="bg-white hover:bg-slate-50/50 rounded-3xl border border-slate-205 shadow-sm p-6 cursor-pointer flex flex-col justify-between group transition-all min-h-[280px] relative overflow-hidden"
        >
          <div className="space-y-6">
            {/* Box Header Icon */}
            <div className="flex justify-between items-start">
              <div className="bg-emerald-50 p-3.5 rounded-2xl border border-emerald-100 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-700 transition-colors">
                <ClipboardList className="w-6 h-6" />
              </div>
              <span className="text-[9px] bg-emerald-100 text-emerald-900 border border-emerald-200 uppercase font-black px-2 py-0.5 rounded-lg tracking-wider">
                ACTIVITIES
              </span>
            </div>

            {/* Box Titles */}
            <div className="space-y-2">
              <h3 className="text-base font-black text-slate-900 group-hover:text-emerald-700 uppercase tracking-wide transition-colors">
                Activities
              </h3>
              <p className="text-slate-500 text-xs font-normal leading-relaxed">
                Manajemen komprehensif rencana kunjungan harian dan hasil pelaksanaan FC. Laporkan setoran, catat janji bayar, dan saring kinerja harian real-time.
              </p>
            </div>
          </div>

          {/* Action indicator */}
          <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-black text-emerald-700 uppercase tracking-wider group-hover:translate-x-1 transition-transform">
            <span>Mulai Registrasi Kunjungan</span>
            <ChevronRight className="w-4 h-4 text-[#F7941D]" />
          </div>
        </motion.div>

        {/* Card 3: RKA Target Kunjungan */}
        <motion.div
          whileHover={{ y: -6, scale: 1.02 }}
          transition={{ duration: 0.2 }}
          onClick={() => onSelectView('rka-target')}
          className="bg-white hover:bg-[#00529C]/5 rounded-3xl border border-blue-150/80 shadow-sm p-6 cursor-pointer flex flex-col justify-between group transition-all min-h-[280px] relative overflow-hidden"
        >
          <div className="space-y-6">
            {/* Box Header Icon */}
            <div className="flex justify-between items-start">
              <div className="bg-blue-50 p-3.5 rounded-2xl border border-sky-100 text-[#00529C] group-hover:bg-[#00529C] group-hover:text-white group-hover:border-blue-600 transition-colors">
                <Target className="w-6 h-6" />
              </div>
              <span className="text-[9px] bg-[#F7941D]/20 text-[#a35e07] border border-[#F7941D]/35 uppercase font-black px-2 py-0.5 rounded-lg tracking-wider">
                RKA TARGETS
              </span>
            </div>

            {/* Box Titles */}
            <div className="space-y-2">
              <h3 className="text-base font-black text-slate-900 group-hover:text-[#00529C] uppercase tracking-wide transition-colors">
                RKA Target Kunjungan
              </h3>
              <p className="text-slate-500 text-xs font-normal leading-relaxed">
                Sistem monitoring RKA harian & bulanan petugas FC. Pantau target setoran Rp 150 Juta per bulan dan aktivitas 15 kunjungan debitur harian.
              </p>
            </div>
          </div>

          {/* Action indicator */}
          <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-black text-[#00529C] uppercase tracking-wider group-hover:translate-x-1 transition-transform">
            <span>Buka Target RKA</span>
            <ChevronRight className="w-4 h-4 text-[#F7941D]" />
          </div>
        </motion.div>

        {/* Card 3: Ranking */}
        <motion.div
          whileHover={{ y: -6, scale: 1.02 }}
          transition={{ duration: 0.2 }}
          onClick={() => onSelectView('ranking-fc')}
          className="bg-white hover:bg-slate-50/50 rounded-3xl border border-slate-205 shadow-sm p-6 cursor-pointer flex flex-col justify-between group transition-all min-h-[280px] relative overflow-hidden"
        >
          <div className="space-y-6">
            {/* Box Header Icon */}
            <div className="flex justify-between items-start">
              <div className="bg-amber-50 p-3.5 rounded-2xl border border-amber-100 text-amber-700 group-hover:bg-amber-500 group-hover:text-white group-hover:border-amber-600 transition-colors">
                <Trophy className="w-6 h-6" />
              </div>
              <span className="text-[9px] bg-amber-100 text-amber-900 border border-amber-200 uppercase font-black px-2 py-0.5 rounded-lg tracking-wider">
                LEADERBOARD
              </span>
            </div>

            {/* Box Titles */}
            <div className="space-y-2">
              <h3 className="text-base font-black text-slate-900 group-hover:text-amber-600 uppercase tracking-wide transition-colors">
                Ranking FC
              </h3>
              <p className="text-slate-500 text-xs font-normal leading-relaxed">
                Peringkat keaktifan petugas Field Collector (FC) berdasarkan akumulasi nominal setoran yang diserahkan. Terbagi dalam Rank A, B, C dan D secara objektif.
              </p>
            </div>
          </div>

          {/* Action indicator */}
          <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-black text-amber-700 uppercase tracking-wider group-hover:translate-x-1 transition-transform">
            <span>Pantau Peringkat FC</span>
            <ChevronRight className="w-4 h-4 text-[#F7941D]" />
          </div>
        </motion.div>

        {/* Card 4: Daftar Petugas & Unit Kerja */}
        <motion.div
          whileHover={{ y: -6, scale: 1.02 }}
          transition={{ duration: 0.2 }}
          onClick={() => onSelectView('unit-list')}
          className="bg-white hover:bg-slate-50/50 rounded-3xl border border-slate-205 shadow-sm p-6 cursor-pointer flex flex-col justify-between group transition-all min-h-[280px] relative overflow-hidden"
        >
          <div className="space-y-6">
            {/* Box Header Icon */}
            <div className="flex justify-between items-start">
              <div className="bg-indigo-50 p-3.5 rounded-2xl border border-indigo-100 text-indigo-700 group-hover:bg-indigo-650 group-hover:text-white group-hover:border-indigo-700 transition-colors">
                <Users className="w-6 h-6" />
              </div>
              <span className="text-[9px] bg-indigo-100 text-indigo-900 border border-indigo-200 uppercase font-black px-2 py-0.5 rounded-lg tracking-wider">
                FC DIRECTORY
              </span>
            </div>

            {/* Box Titles */}
            <div className="space-y-2">
              <h3 className="text-base font-black text-slate-900 group-hover:text-indigo-700 uppercase tracking-wide transition-colors">
                Daftar Petugas & Unit
              </h3>
              <p className="text-slate-550 text-xs font-normal leading-relaxed">
                Kelola daftar petugas Field Collector (FC) dan unit kerja. Anda bisa menambah petugas FC baru atau menghapus petugas yang dinonaktifkan.
              </p>
            </div>
          </div>

          {/* Action indicator */}
          <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-black text-indigo-700 uppercase tracking-wider group-hover:translate-x-1 transition-transform">
            <span>Kelola Daftar Petugas</span>
            <ChevronRight className="w-4 h-4 text-[#F7941D]" />
          </div>
        </motion.div>

      </div>
    </motion.div>
  );
}
