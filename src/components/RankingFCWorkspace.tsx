import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Trophy, 
  ArrowLeft, 
  Search, 
  Award, 
  TrendingUp, 
  TrendingDown, 
  Coins, 
  ShieldAlert,
  Sparkles,
  Building2,
  Users
} from 'lucide-react';
import { UnitFC } from '../data';

interface RankingFCWorkspaceProps {
  units: UnitFC[];
  onBackToMenu: () => void;
  formatRupiah: (val: number) => string;
}

export default function RankingFCWorkspace({ units, onBackToMenu, formatRupiah }: RankingFCWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeRankFilter, setActiveRankFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('ALL');

  // Map units to FC ranking objects
  const fcRankings = React.useMemo(() => {
    return units.filter(unit => !unit.isDeleted).map(unit => {
      const amount = Number(unit.cumulativePayments) || 0;
      let rank: 'A' | 'B' | 'C' | 'D' = 'D';

      if (amount > 150000000) {
        rank = 'A';
      } else if (amount >= 100000000 && amount <= 150000000) {
        rank = 'B';
      } else if (amount >= 50000000 && amount < 100000000) {
        rank = 'C';
      } else {
        rank = 'D';
      }

      return {
        id: unit.id,
        fcName: unit.fcName,
        unitName: unit.name,
        amount: amount,
        rank: rank,
        visitCount: Number(unit.cumulativeVisits) || 0
      };
    });
  }, [units]);

  // Sort by Rank tier (A -> B -> C -> D) and inside each tier, sorted by highest payment nominal (amount descending)
  // And apply searching
  const processedRankings = React.useMemo(() => {
    const searchFiltered = fcRankings.filter(fc => 
      fc.fcName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      fc.unitName.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // Group by rank
    const rankGroups: Record<'A' | 'B' | 'C' | 'D', typeof fcRankings> = {
      A: [],
      B: [],
      C: [],
      D: []
    };

    searchFiltered.forEach(fc => {
      rankGroups[fc.rank].push(fc);
    });

    // Sort descending by payment/bill nominal (highest to lowest amount)
    const sortByAmountDescending = (a: typeof fcRankings[0], b: typeof fcRankings[0]) => {
      if (b.amount !== a.amount) {
        return b.amount - a.amount;
      }
      return a.fcName.localeCompare(b.fcName, 'id');
    };

    rankGroups.A.sort(sortByAmountDescending);
    rankGroups.B.sort(sortByAmountDescending);
    rankGroups.C.sort(sortByAmountDescending);
    rankGroups.D.sort(sortByAmountDescending);

    // Combine or filter according to active badge filter
    if (activeRankFilter === 'ALL') {
      return [
        ...rankGroups.A,
        ...rankGroups.B,
        ...rankGroups.C,
        ...rankGroups.D
      ];
    } else {
      return rankGroups[activeRankFilter];
    }
  }, [fcRankings, searchQuery, activeRankFilter]);

  // Rank distribution count
  const countByRank = React.useMemo(() => {
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    fcRankings.forEach(fc => {
      counts[fc.rank]++;
    });
    return counts;
  }, [fcRankings]);

  // Sum total payments collected across all ranks
  const totalCollectedAcrossAll = React.useMemo(() => {
    return fcRankings.reduce((sum, fc) => sum + fc.amount, 0);
  }, [fcRankings]);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.99 }}
      className="space-y-6 max-w-5xl mx-auto w-full"
    >
      {/* Header controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <button 
          onClick={onBackToMenu}
          className="inline-flex items-center space-x-2 text-xs font-bold text-[#00529C] hover:text-blue-800 transition-colors bg-white px-4 py-3 rounded-xl border border-slate-200 cursor-pointer shadow-sm uppercase tracking-wider font-sans"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Menu Utama</span>
        </button>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nama petugas FC atau Unit..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-[#00529C] outline-none text-slate-750 font-semibold"
          />
        </div>
      </div>

      {/* Hero Performance Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm relative overflow-hidden">
        <div className="absolute top-[-50%] left-[-10%] w-[350px] h-[350px] bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight leading-none flex items-center gap-2">
              <Trophy className="w-6 h-6 text-amber-500 animate-bounce" />
              Peringkat Kinerja Field Collector
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-3 text-center">
              <p className="text-[10px] text-amber-800 font-extrabold uppercase tracking-wider">Rank A</p>
              <p className="text-xl font-black text-amber-900 mt-1">{countByRank.A}</p>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-2xl p-3 text-center">
              <p className="text-[10px] text-blue-800 font-extrabold uppercase tracking-wider">Rank B</p>
              <p className="text-xl font-black text-blue-900 mt-1">{countByRank.B}</p>
            </div>
            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-3 text-center">
              <p className="text-[10px] text-indigo-805 font-extrabold uppercase tracking-wider">Rank C</p>
              <p className="text-xl font-black text-indigo-900 mt-1">{countByRank.C}</p>
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 text-center">
              <p className="text-[10px] text-slate-800 font-extrabold uppercase tracking-wider">Rank D</p>
              <p className="text-xl font-black text-slate-900 mt-1">{countByRank.D}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Rank Filters Switcher Badges */}
      <div className="flex flex-wrap gap-2.5">
        <button
          onClick={() => setActiveRankFilter('ALL')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer border ${
            activeRankFilter === 'ALL' 
              ? 'bg-[#00529C] text-white border-blue-700 shadow-sm' 
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Semua Rank ({fcRankings.length})
        </button>
        <button
          onClick={() => setActiveRankFilter('A')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer border flex items-center gap-1.5 ${
            activeRankFilter === 'A' 
              ? 'bg-amber-500 text-white border-amber-600 shadow-sm' 
              : 'bg-white text-amber-700 border-amber-200 hover:bg-amber-50'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-amber-200"></span>
          Rank A ({countByRank.A})
        </button>
        <button
          onClick={() => setActiveRankFilter('B')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer border flex items-center gap-1.5 ${
            activeRankFilter === 'B' 
              ? 'bg-blue-600 text-white border-blue-700 shadow-sm' 
              : 'bg-white text-blue-700 border-blue-200 hover:bg-blue-50'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-blue-300"></span>
          Rank B ({countByRank.B})
        </button>
        <button
          onClick={() => setActiveRankFilter('C')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer border flex items-center gap-1.5 ${
            activeRankFilter === 'C' 
              ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm' 
              : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-indigo-300"></span>
          Rank C ({countByRank.C})
        </button>
        <button
          onClick={() => setActiveRankFilter('D')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer border flex items-center gap-1.5 ${
            activeRankFilter === 'D' 
              ? 'bg-slate-600 text-white border-slate-705 shadow-sm' 
              : 'bg-white text-slate-750 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-slate-350"></span>
          Rank D ({countByRank.D})
        </button>
      </div>

      {/* Leaderboard Cards layout (No numbers displayed as requested) */}
      <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full">
        {processedRankings.length > 0 ? (
          processedRankings.map((fc) => {
            // Style properties based on rank
            let badgeBg = 'bg-slate-100 text-slate-800 border-slate-200';
            let cardBg = 'bg-white border-slate-205';
            let rankText = 'Rank D';
            let badgeColors = 'bg-slate-400';
            let glowAccent = '';

            if (fc.rank === 'A') {
              badgeBg = 'bg-gradient-to-r from-amber-500 to-yellow-500 text-white border-amber-400';
              cardBg = 'bg-gradient-to-r from-amber-50/20 to-white border-amber-250';
              rankText = '🎖️ Rank A';
              badgeColors = 'bg-amber-400';
              glowAccent = 'shadow-[0_4px_16px_rgba(245,158,11,0.06)]';
            } else if (fc.rank === 'B') {
              badgeBg = 'bg-blue-100 text-blue-800 border-blue-200';
              cardBg = 'bg-gradient-to-r from-blue-50/10 to-white border-blue-200';
              rankText = '⭐ Rank B';
              badgeColors = 'bg-blue-505';
            } else if (fc.rank === 'C') {
              badgeBg = 'bg-indigo-100 text-indigo-800 border-indigo-200';
              cardBg = 'bg-white border-slate-205';
              rankText = 'Rank C';
              badgeColors = 'bg-indigo-500';
            }

            return (
              <motion.div
                layout
                key={fc.id}
                className={`p-5 rounded-2xl border ${cardBg} ${glowAccent} hover:shadow-md transition-all flex justify-between items-center group relative overflow-hidden`}
              >
                <div className="flex items-center space-x-4 z-10">
                  {/* Symbol Badge */}
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 transition-transform group-hover:scale-105 ${
                    fc.rank === 'A' ? 'bg-amber-100 text-amber-700' :
                    fc.rank === 'B' ? 'bg-blue-100 text-blue-700' :
                    fc.rank === 'C' ? 'bg-indigo-100 text-indigo-700' :
                    'bg-slate-100 text-slate-600'
                  }`}>
                    {fc.rank}
                  </div>

                  <div className="space-y-1">
                    {/* FC Name - Prominent and stylized */}
                    <h4 className="font-extrabold text-slate-900 group-hover:text-[#00529C] transition-colors leading-tight text-sm uppercase">
                      {fc.fcName}
                    </h4>
                    {/* Office unit */}
                    <p className="text-[11px] text-slate-500 flex items-center gap-1 font-semibold uppercase">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      {fc.unitName.replace("BRI Unit ", "")}
                    </p>
                  </div>
                </div>

                <div className="text-right z-10 flex flex-col items-end gap-1 shrink-0">
                  {/* Formatted currency output */}
                  <span className="font-mono text-sm font-extrabold text-slate-850 group-hover:text-[#00529C] transition-colors">
                    {formatRupiah(fc.amount)}
                  </span>
                  {/* Rank badge */}
                  <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${badgeBg}`}>
                    {rankText}
                  </span>
                </div>
              </motion.div>
            );
          })
        ) : (
          <div className="w-full bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-400">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <span>Tidak ditemukan petugas FC pada rank terpilih.</span>
          </div>
        )}
      </div>

    </motion.div>
  );
}
