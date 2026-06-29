import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Target, 
  DollarSign, 
  CheckCircle, 
  AlertCircle, 
  Calendar, 
  TrendingUp, 
  Users, 
  Award, 
  Info, 
  Search, 
  ChevronRight, 
  ChevronDown, 
  ChevronUp, 
  ArrowLeft,
  Briefcase,
  Layers,
  MapPin,
  ClipboardCheck,
  TrendingDown,
  UserCheck
} from 'lucide-react';
import { UnitFC } from '../data';
import { FCVisit } from '../App';

interface RKATargetWorkspaceProps {
  units: UnitFC[];
  visits: Record<string, FCVisit[]>;
  onBackToMenu: () => void;
  formatRupiah: (val: number) => string;
  selectedMonth: number;
  setSelectedMonth: (month: number) => void;
  monthsList: { name: string; value: number }[];
  getUnitDisplayInfo: (unit: UnitFC) => { code: string; cleanName: string };
}

type FilterTab = 'ALL' | 'PAYMENT_ACHIEVED' | 'PAYMENT_BELOW' | 'VISIT_ACHIEVED' | 'VISIT_BELOW';

export function RKATargetWorkspace({
  units,
  visits,
  onBackToMenu,
  formatRupiah,
  selectedMonth,
  setSelectedMonth,
  monthsList,
  getUnitDisplayInfo,
}: RKATargetWorkspaceProps) {
  // Target constants
  const MONTHLY_PAYMENT_TARGET = 150000000; // Rp 150 Juta
  const DAILY_VISIT_TARGET = 15; // 15 nasabah
  const DAILY_PAYMENT_TARGET = 5000000; // Rp 5 Juta

  // Helper for RKA Success presentation colors:
  // - Achievement < 85 (0-84): Red (rose)
  // - Achievement < 99 (85-98): Yellow (amber)
  // - Achievement >= 99 (99-110+): Green (emerald)
  const getProgressColor = (pct: number) => {
    if (pct < 85) {
      return {
        bg: 'bg-gradient-to-r from-rose-500 to-rose-600 bg-rose-500',
        text: 'text-rose-600',
        badge: 'bg-rose-500/10 text-rose-600 border border-rose-500/15'
      };
    }
    if (pct < 99) {
      return {
        bg: 'bg-gradient-to-r from-amber-400 to-amber-500 bg-amber-400',
        text: 'text-amber-500',
        badge: 'bg-[#F7941D]/10 text-[#F7941D] border border-[#F7941D]/15'
      };
    }
    return {
      bg: 'bg-gradient-to-r from-emerald-500 to-emerald-600 bg-emerald-500',
      text: 'text-emerald-600',
      badge: 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/15'
    };
  };

  // Indonesian National Holidays in 2026
  const HOLIDAYS_2026: Record<string, string> = useMemo(() => ({
    "2026-01-01": "Tahun Baru 2026 Masehi",
    "2026-01-17": "Isra Mi'raj Nabi Muhammad SAW",
    "2026-02-17": "Tahun Baru Imlek 2577 Kongzili",
    "2026-03-19": "Hari Suci Nyepi Tahun Baru Saka 1948",
    "2026-03-20": "Hari Raya Idul Fitri 1447 H",
    "2026-03-21": "Hari Raya Idul Fitri 1447 H",
    "2026-04-03": "Wafat Isa Almasih",
    "2026-05-01": "Hari Buruh Internasional",
    "2026-05-14": "Kenaikan Yesus Kristus",
    "2026-05-27": "Hari Raya Waisak 2570 BE / Idul Adha 1447 H",
    "2026-06-01": "Hari Lahir Pancasila",
    "2026-06-16": "Tahun Baru Islam 1448 H",
    "2026-08-17": "Hari Proklamasi Kemerdekaan RI Ke-81",
    "2026-08-25": "Maulid Nabi Muhammad SAW",
    "2026-12-25": "Hari Raya Natal",
  }), []);

  // Local state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [evaluationMode, setEvaluationMode] = useState<'DAILY' | 'WEEKLY' | 'MONTHLY'>('DAILY');
  const [selectedWeek, setSelectedWeek] = useState<1 | 2 | 3 | 4>(1);
  
  // Date selector for evaluating daily visit target
  // Default to today or first available date for the selected month to ensure data visibility
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });

  // Track expanded cards for inspection
  const [expandedUnitId, setExpandedUnitId] = useState<string | null>(null);

  // Track active sub-tabs (DAILY / WEEKLY / MONTHLY) inside expanded cards
  const [domesticTab, setDomesticTab] = useState<Record<string, 'DAILY' | 'WEEKLY' | 'MONTHLY'>>({});

  // Active units list (excluding deleted)
  const activeUnits = useMemo(() => {
    return units.filter(u => !u.isDeleted);
  }, [units]);

  // Generate calendar days for the selected month in 2026
  const monthDays = useMemo(() => {
    const days = [];
    const numDays = new Date(2026, selectedMonth, 0).getDate();
    for (let d = 1; d <= numDays; d++) {
      const dateStr = `2026-${String(selectedMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dateObj = new Date(2026, selectedMonth - 1, d);
      const dayOfWeek = dateObj.getDay(); // 0 is Sunday, 5 is Friday, 6 is Saturday
      
      let status: 'workday' | 'weekend' | 'holiday' = 'workday';
      let label = 'Hari Kerja';
      
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        status = 'weekend';
        label = dayOfWeek === 0 ? 'Hari Minggu' : 'Hari Sabtu';
      } else if (HOLIDAYS_2026[dateStr]) {
        status = 'holiday';
        label = HOLIDAYS_2026[dateStr];
      }
      
      days.push({
        dateStr,
        dayNum: d,
        dayOfWeek,
        status,
        label
      });
    }
    return days;
  }, [selectedMonth, HOLIDAYS_2026]);

  // Divide the month into 4 weeks ending on Fridays
  const weeksMeta = useMemo(() => {
    const fridays = monthDays.filter(d => d.dayOfWeek === 5);
    const f1 = fridays[0]?.dayNum || 7;
    const f2 = fridays[1]?.dayNum || 14;
    const f3 = fridays[2]?.dayNum || 21;

    const getWeekForDay = (dayNum: number) => {
      if (dayNum <= f1) return 1;
      if (dayNum <= f2) return 2;
      if (dayNum <= f3) return 3;
      return 4;
    };

    const totalWorkdays = monthDays.filter(d => d.status === 'workday').length;

    const w1Days = monthDays.filter(d => d.dayNum <= f1);
    const w2Days = monthDays.filter(d => d.dayNum > f1 && d.dayNum <= f2);
    const w3Days = monthDays.filter(d => d.dayNum > f2 && d.dayNum <= f3);
    const w4Days = monthDays.filter(d => d.dayNum > f3);

    const w1Workdays = w1Days.filter(d => d.status === 'workday').length;
    const w2Workdays = w2Days.filter(d => d.status === 'workday').length;
    const w3Workdays = w3Days.filter(d => d.status === 'workday').length;
    const w4Workdays = w4Days.filter(d => d.status === 'workday').length;

    const totalVisitsTargetTotal = 300;
    const totalPaymentTargetTotal = 150000000;

    const w1VisitsTarget = totalWorkdays > 0 ? (w1Workdays / totalWorkdays) * totalVisitsTargetTotal : 75;
    const w2VisitsTarget = totalWorkdays > 0 ? (w2Workdays / totalWorkdays) * totalVisitsTargetTotal : 75;
    const w3VisitsTarget = totalWorkdays > 0 ? (w3Workdays / totalWorkdays) * totalVisitsTargetTotal : 75;
    const w4VisitsTarget = totalWorkdays > 0 ? (w4Workdays / totalWorkdays) * totalVisitsTargetTotal : 75;

    const w1PaymentTarget = totalWorkdays > 0 ? (w1Workdays / totalWorkdays) * totalPaymentTargetTotal : 37500000;
    const w2PaymentTarget = totalWorkdays > 0 ? (w2Workdays / totalWorkdays) * totalPaymentTargetTotal : 37500000;
    const w3PaymentTarget = totalWorkdays > 0 ? (w3Workdays / totalWorkdays) * totalPaymentTargetTotal : 37500000;
    const w4PaymentTarget = totalWorkdays > 0 ? (w4Workdays / totalWorkdays) * totalPaymentTargetTotal : 37500000;

    return {
      totalWorkdays,
      getWeekForDay,
      weeks: {
        1: {
          days: w1Days,
          workdaysCount: w1Workdays,
          visitsTarget: w1VisitsTarget,
          paymentTarget: w1PaymentTarget,
          visitsTargetCum: w1VisitsTarget,
          paymentTargetCum: w1PaymentTarget,
        },
        2: {
          days: w2Days,
          workdaysCount: w2Workdays,
          visitsTarget: w2VisitsTarget,
          paymentTarget: w2PaymentTarget,
          visitsTargetCum: w1VisitsTarget + w2VisitsTarget,
          paymentTargetCum: w1PaymentTarget + w2PaymentTarget,
        },
        3: {
          days: w3Days,
          workdaysCount: w3Workdays,
          visitsTarget: w3VisitsTarget,
          paymentTarget: w3PaymentTarget,
          visitsTargetCum: w1VisitsTarget + w2VisitsTarget + w3VisitsTarget,
          paymentTargetCum: w1PaymentTarget + w2PaymentTarget + w3PaymentTarget,
        },
        4: {
          days: w4Days,
          workdaysCount: w4Workdays,
          visitsTarget: w4VisitsTarget,
          paymentTarget: w4PaymentTarget,
          visitsTargetCum: totalVisitsTargetTotal,
          paymentTargetCum: totalPaymentTargetTotal,
        }
      }
    };
  }, [monthDays]);

  // Derive RKA metrics and achievement states for all units
  const unitsTargetStatus = useMemo(() => {
    return activeUnits.map(unit => {
      const { code, cleanName } = getUnitDisplayInfo(unit);
      
      const unitVisitsList = visits[unit.id] || [];
      const isPlan = (v: any) => v.isRencana === true || String(v.isRencana) === 'true';

      // Get all completed visits in the selected month
      const monthPrefix = `2026-${String(selectedMonth).padStart(2, '0')}`;
      const monthVisits = unitVisitsList.filter(
        v => !isPlan(v) && v.visitDate && v.visitDate.startsWith(monthPrefix)
      );

      // Monthly rekap
      const monthlyVisitsActual = monthVisits.length;
      const monthlyPaymentActual = monthVisits.reduce((sum, v) => sum + (Number(v.setorPokok) || 0), 0);
      const isPaymentAchieved = monthlyPaymentActual >= MONTHLY_PAYMENT_TARGET;
      const paymentProgressPct = (monthlyPaymentActual / MONTHLY_PAYMENT_TARGET) * 100;
      const remainingPayment = isPaymentAchieved ? 0 : MONTHLY_PAYMENT_TARGET - monthlyPaymentActual;

      const isVisitsAchieved = monthlyVisitsActual >= 300;
      const visitsProgressPct = (monthlyVisitsActual / 300) * 100;
      const remainingVisits = isVisitsAchieved ? 0 : 300 - monthlyVisitsActual;

      // Daily metrics for selectedDate
      const dailyVisits = unitVisitsList.filter(v => !isPlan(v) && v.visitDate === selectedDate);
      const dailyVisitsActual = dailyVisits.length;
      const dailyPaymentActual = dailyVisits.reduce((sum, v) => sum + (Number(v.setorPokok) || 0), 0);

      const isDailyVisitsAchieved = dailyVisitsActual >= DAILY_VISIT_TARGET;
      const dailyVisitsProgressPct = (dailyVisitsActual / DAILY_VISIT_TARGET) * 100;
      const remainingDailyVisits = isDailyVisitsAchieved ? 0 : DAILY_VISIT_TARGET - dailyVisitsActual;

      const isDailyPaymentAchieved = dailyPaymentActual >= DAILY_PAYMENT_TARGET;
      const dailyPaymentProgressPct = (dailyPaymentActual / DAILY_PAYMENT_TARGET) * 100;
      const remainingDailyPayment = isDailyPaymentAchieved ? 0 : DAILY_PAYMENT_TARGET - dailyPaymentActual;

      // Weekly cumulative metrics for selectedWeek
      const unitWeeksActual = {
        1: { visitsCount: 0, paymentSum: 0 },
        2: { visitsCount: 0, paymentSum: 0 },
        3: { visitsCount: 0, paymentSum: 0 },
        4: { visitsCount: 0, paymentSum: 0 }
      };

      monthVisits.forEach(v => {
        const dayNum = new Date(v.visitDate).getDate(); // 1 to 31
        if (!isNaN(dayNum)) {
          const wk = weeksMeta.getWeekForDay(dayNum) as 1 | 2 | 3 | 4;
          unitWeeksActual[wk].visitsCount++;
          unitWeeksActual[wk].paymentSum += Number(v.setorPokok) || 0;
        }
      });

      const cumWeeksActual = {
        1: {
          visitsCount: unitWeeksActual[1].visitsCount,
          paymentSum: unitWeeksActual[1].paymentSum
        },
        2: {
          visitsCount: unitWeeksActual[1].visitsCount + unitWeeksActual[2].visitsCount,
          paymentSum: unitWeeksActual[1].paymentSum + unitWeeksActual[2].paymentSum
        },
        3: {
          visitsCount: unitWeeksActual[1].visitsCount + unitWeeksActual[2].visitsCount + unitWeeksActual[3].visitsCount,
          paymentSum: unitWeeksActual[1].paymentSum + unitWeeksActual[2].paymentSum + unitWeeksActual[3].paymentSum
        },
        4: {
          visitsCount: unitWeeksActual[1].visitsCount + unitWeeksActual[2].visitsCount + unitWeeksActual[3].visitsCount + unitWeeksActual[4].visitsCount,
          paymentSum: unitWeeksActual[1].paymentSum + unitWeeksActual[2].paymentSum + unitWeeksActual[3].paymentSum + unitWeeksActual[4].paymentSum
        }
      };

      const selectedWeekVisitsTarget = weeksMeta.weeks[selectedWeek].visitsTargetCum;
      const selectedWeekPaymentTarget = weeksMeta.weeks[selectedWeek].paymentTargetCum;

      const actWeeklyVisits = cumWeeksActual[selectedWeek].visitsCount;
      const actWeeklyPayment = cumWeeksActual[selectedWeek].paymentSum;

      const isWeeklyVisitsAchieved = actWeeklyVisits >= selectedWeekVisitsTarget;
      const weeklyVisitsProgressPct = (actWeeklyVisits / selectedWeekVisitsTarget) * 100;
      const remainingWeeklyVisits = isWeeklyVisitsAchieved ? 0 : Math.ceil(selectedWeekVisitsTarget - actWeeklyVisits);

      const isWeeklyPaymentAchieved = actWeeklyPayment >= selectedWeekPaymentTarget;
      const weeklyPaymentProgressPct = (actWeeklyPayment / selectedWeekPaymentTarget) * 100;
      const remainingWeeklyPayment = isWeeklyPaymentAchieved ? 0 : selectedWeekPaymentTarget - actWeeklyPayment;

      // Active mode specific variables for unified presentation
      let activePaymentActual = 0;
      let activePaymentTarget = 0;
      let activePaymentProgressPct = 0;
      let isActivePaymentAchieved = false;
      let activeRemainingPayment = 0;

      let activeVisitsActual = 0;
      let activeVisitsTarget = 0;
      let activeVisitsProgressPct = 0;
      let isActiveVisitsAchieved = false;
      let activeRemainingVisits = 0;

      if (evaluationMode === 'DAILY') {
        activePaymentActual = dailyPaymentActual;
        activePaymentTarget = DAILY_PAYMENT_TARGET;
        activePaymentProgressPct = dailyPaymentProgressPct;
        isActivePaymentAchieved = isDailyPaymentAchieved;
        activeRemainingPayment = remainingDailyPayment;

        activeVisitsActual = dailyVisitsActual;
        activeVisitsTarget = DAILY_VISIT_TARGET;
        activeVisitsProgressPct = dailyVisitsProgressPct;
        isActiveVisitsAchieved = isDailyVisitsAchieved;
        activeRemainingVisits = remainingDailyVisits;
      } else if (evaluationMode === 'WEEKLY') {
        activePaymentActual = actWeeklyPayment;
        activePaymentTarget = selectedWeekPaymentTarget;
        activePaymentProgressPct = weeklyPaymentProgressPct;
        isActivePaymentAchieved = isWeeklyPaymentAchieved;
        activeRemainingPayment = remainingWeeklyPayment;

        activeVisitsActual = actWeeklyVisits;
        activeVisitsTarget = selectedWeekVisitsTarget;
        activeVisitsProgressPct = weeklyVisitsProgressPct;
        isActiveVisitsAchieved = isWeeklyVisitsAchieved;
        activeRemainingVisits = remainingWeeklyVisits;
      } else {
        activePaymentActual = monthlyPaymentActual;
        activePaymentTarget = MONTHLY_PAYMENT_TARGET;
        activePaymentProgressPct = paymentProgressPct;
        isActivePaymentAchieved = isPaymentAchieved;
        activeRemainingPayment = remainingPayment;

        activeVisitsActual = monthlyVisitsActual;
        activeVisitsTarget = 300;
        activeVisitsProgressPct = visitsProgressPct;
        isActiveVisitsAchieved = isVisitsAchieved;
        activeRemainingVisits = remainingVisits;
      }

      // Calculate workdays count in monthly calendar with at least 1 visit (for consistency ratio score)
      const daysWithVisits = new Set(monthVisits.map(v => v.visitDate));
      const workdaysCoveredCount = monthDays.filter(day => day.status === 'workday' && daysWithVisits.has(day.dateStr)).length;
      const totalWorkdaysThisMonth = monthDays.filter(day => day.status === 'workday').length;
      
      const consistencyPct = totalWorkdaysThisMonth > 0 ? (workdaysCoveredCount / totalWorkdaysThisMonth) * 100 : 0;
      let consistencyRating: 'SANGAT_KONSISTEN' | 'MENUMPUK_DI_AKHIR' | 'PERLU_PEMBINAAN' = 'PERLU_PEMBINAAN';
      if (consistencyPct >= 65) {
        consistencyRating = 'SANGAT_KONSISTEN';
      } else if (monthlyPaymentActual > 30000000 || monthlyVisitsActual > 40) {
        consistencyRating = 'MENUMPUK_DI_AKHIR';
      }

      return {
        ...unit,
        displayName: cleanName,
        displayCode: code,
        
        // Month summaries
        monthlyVisitsActual,
        monthlyPaymentActual,
        isPaymentAchieved,
        paymentProgressPct,
        remainingPayment,
        isVisitsAchieved,
        visitsProgressPct,
        remainingVisits,

        // Daily summaries
        dailyVisitsActual,
        dailyPaymentActual,
        isDailyVisitsAchieved,
        dailyVisitsProgressPct,
        remainingDailyVisits,
        isDailyPaymentAchieved,
        dailyPaymentProgressPct,
        remainingDailyPayment,

        // Weekly summaries
        unitWeeksActual,
        cumWeeksActual,
        actWeeklyVisits,
        actWeeklyPayment,
        isWeeklyVisitsAchieved,
        weeklyVisitsProgressPct,
        remainingWeeklyVisits,
        isWeeklyPaymentAchieved,
        weeklyPaymentProgressPct,
        remainingWeeklyPayment,

        // Consistency info
        workdaysCoveredCount,
        totalWorkdaysThisMonth,
        consistencyPct,
        consistencyRating,

        // Unified active values
        activePaymentActual,
        activePaymentTarget,
        activePaymentProgressPct,
        isActivePaymentAchieved,
        activeRemainingPayment,

        activeVisitsActual,
        activeVisitsTarget,
        activeVisitsProgressPct,
        isActiveVisitsAchieved,
        activeRemainingVisits,

        dailyVisits, // Visits list on selectedDate
        monthVisits // Visits list on selectedMonth
      };
    });
  }, [activeUnits, visits, selectedDate, selectedMonth, selectedWeek, evaluationMode, weeksMeta, monthDays, getUnitDisplayInfo]);

  // Aggregate stats across the whole active team
  const summaryStats = useMemo(() => {
    const totalUnitsCount = unitsTargetStatus.length;
    if (totalUnitsCount === 0) {
      return {
        totalTarget: 0,
        totalActual: 0,
        totalPct: 0,
        unitsMeetingPayment: 0,
        unitsMeetingVisits: 0
      };
    }

    let totalTarget = 0;
    let totalActual = 0;
    let unitsMeetingPayment = 0;
    let unitsMeetingVisits = 0;

    if (evaluationMode === 'DAILY') {
      totalTarget = totalUnitsCount * DAILY_PAYMENT_TARGET;
      totalActual = unitsTargetStatus.reduce((sum, u) => sum + u.dailyPaymentActual, 0);
      unitsMeetingPayment = unitsTargetStatus.filter(u => u.isDailyPaymentAchieved).length;
      unitsMeetingVisits = unitsTargetStatus.filter(u => u.isDailyVisitsAchieved).length;
    } else if (evaluationMode === 'WEEKLY') {
      const selectedWeekPaymentTarget = weeksMeta.weeks[selectedWeek].paymentTargetCum;
      totalTarget = totalUnitsCount * selectedWeekPaymentTarget;
      totalActual = unitsTargetStatus.reduce((sum, u) => sum + u.actWeeklyPayment, 0);
      unitsMeetingPayment = unitsTargetStatus.filter(u => u.isWeeklyPaymentAchieved).length;
      unitsMeetingVisits = unitsTargetStatus.filter(u => u.isWeeklyVisitsAchieved).length;
    } else {
      totalTarget = totalUnitsCount * MONTHLY_PAYMENT_TARGET;
      totalActual = unitsTargetStatus.reduce((sum, u) => sum + u.monthlyPaymentActual, 0);
      unitsMeetingPayment = unitsTargetStatus.filter(u => u.isPaymentAchieved).length;
      unitsMeetingVisits = unitsTargetStatus.filter(u => u.isVisitsAchieved).length;
    }

    const totalPct = totalTarget > 0 ? (totalActual / totalTarget) * 100 : 0;

    return {
      totalTarget,
      totalActual,
      totalPct,
      unitsMeetingPayment,
      unitsMeetingVisits
    };
  }, [unitsTargetStatus, evaluationMode, selectedWeek, weeksMeta]);

  // Filter & Search the list based on search term and active tab selection
  const filteredUnits = useMemo(() => {
    return unitsTargetStatus.filter(item => {
      // Search term filter
      const matchesSearch = 
        item.fcName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.displayCode.includes(searchQuery);

      if (!matchesSearch) return false;

      // Status tab filter
      switch (activeTab) {
        case 'PAYMENT_ACHIEVED':
          return item.isActivePaymentAchieved;
        case 'PAYMENT_BELOW':
          return !item.isActivePaymentAchieved;
        case 'VISIT_ACHIEVED':
          return item.isActiveVisitsAchieved;
        case 'VISIT_BELOW':
          return !item.isActiveVisitsAchieved;
        case 'ALL':
        default:
          return true;
      }
    });
  }, [unitsTargetStatus, searchQuery, activeTab]);

  const toggleExpandUnit = (id: string) => {
    setExpandedUnitId(expandedUnitId === id ? null : id);
  };

  // List of unique dates with existing visits to help in selecting active metrics, sorts descending
  const uniqueVisitDates = useMemo(() => {
    const dates = new Set<string>();
    Object.values(visits).forEach(arr => {
      arr.forEach(v => {
        if (v.visitDate) dates.add(v.visitDate);
      });
    });
    
    // Convert to list & sort descending
    return Array.from(dates).sort((a, b) => b.localeCompare(a));
  }, [visits]);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.99 }}
      className="space-y-6 max-w-5xl mx-auto w-full"
    >
      {/* HEADER NAVIGATION */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <button 
          onClick={onBackToMenu}
          className="inline-flex items-center space-x-2 text-xs font-bold text-[#00529C] hover:text-blue-800 transition-colors bg-white px-4 py-3 rounded-xl border border-slate-200 cursor-pointer shadow-sm uppercase tracking-wider font-sans whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Menu Utama</span>
        </button>

        {/* Global Synchronization Badge & Month Selector Link */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          {/* Synchronized Month Dropdown */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-sm text-xs font-semibold text-slate-700">
            <Calendar className="w-4 h-4 mr-2 text-[#00529C]" />
            <span className="text-slate-500 mr-2 uppercase tracking-wide text-[10px]">Bulan Kerja:</span>
            <select 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-transparent focus:outline-none text-[#00529C] font-extrabold cursor-pointer uppercase pr-2"
            >
              {monthsList.map(m => (
                <option key={m.value} value={m.value} className="text-slate-800 bg-white font-sans">{m.name}</option>
              ))}
            </select>
            <span className="font-bold text-[#F7941D] text-[10px] ml-1 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-100">2026</span>
          </div>

          <div className="flex items-center space-x-2 text-[10px] font-extrabold uppercase bg-emerald-500/10 text-emerald-700 border border-emerald-500/15 px-3 py-2 rounded-xl">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Real-time Sync dengan Activities</span>
          </div>
        </div>
      </div>

      {/* RKA TITLE SECTION */}
      <div className="bg-gradient-to-r from-[#00529C]/95 via-[#003B73] to-[#042A50] rounded-3xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border border-white/10">
        <div className="absolute -right-16 -top-16 w-48 h-48 bg-white/5 rounded-full blur-2xl pointer-events-none" />
        <div className="space-y-2 relative z-10">
          <div className="bg-[#F7941D] text-white text-[9px] uppercase font-black px-2.5 py-1 rounded-lg tracking-wider w-max">
            Rencana Kerja & Anggaran (RKA)
          </div>
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight flex items-center gap-2">
            <Target className="w-6 h-6 text-[#F7941D]" />
            RKA Target Kunjungan & Pembayaran
          </h2>
        </div>
        <div className="bg-white/15 backdrop-blur-md rounded-2xl p-4 border border-white/10 shrink-0 self-stretch sm:self-auto text-center sm:text-left">
          <div className="text-[10px] text-blue-200 uppercase font-bold tracking-wider">Tingkat Capaian Kumulatif</div>
          <div className="text-2xl sm:text-3xl font-black text-[#F7941D] font-mono tracking-tight mt-1">{summaryStats.totalPct.toFixed(1)}%</div>
          <div className="text-[9px] text-blue-100 mt-1">Dari total target operasional tim</div>
        </div>
      </div>

      {/* METRIC AGGREGATE ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        
        {/* Card 1: Total Realisasi Setoran */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div className="space-y-1.5 flex-1 pr-2">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider font-sans block">Total Realisasi Setoran</span>
            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
              <span 
                style={{ backgroundColor: "#cde4ee", borderColor: "#6ccee9" }}
                className="text-lg font-black text-slate-900 font-mono block leading-none px-2 py-0.5 rounded border"
              >
                {formatRupiah(summaryStats.totalActual)}
              </span>
              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${getProgressColor(summaryStats.totalPct).badge}`}>
                {summaryStats.totalPct.toFixed(1)}% Capai
              </span>
            </div>
            <span className="text-[10px] text-slate-500 font-sans block">
              Target: <span className="font-bold">{formatRupiah(summaryStats.totalTarget)}</span>
            </span>
          </div>
          <div className="bg-emerald-50 p-3.5 rounded-2xl border border-emerald-100 text-[#10b981] shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: FC Capai Target Bulanan */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div className="space-y-1.5 flex-1 pr-2">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider font-sans block">Lunas Target Bulanan</span>
            <div className="flex items-baseline space-x-1">
              <span className="text-xl font-black text-slate-900 font-mono">{summaryStats.unitsMeetingPayment}</span>
              <span className="text-xs text-slate-400 font-bold font-sans">/ {summaryStats.totalActual > 0 ? activeUnits.length : 0} FC</span>
            </div>
            <span className="text-[10px] text-slate-500 font-sans block">
              Target minimum <span className="font-bold font-mono">Rp 150M</span>/bulan
            </span>
          </div>
          <div className="bg-amber-50 p-3.5 rounded-2xl border border-amber-100 text-[#F7941D] shrink-0">
            <Award className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: FC Lolos Target Kunjungan */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div className="space-y-1.5 flex-1 pr-2">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider font-sans block">
              {evaluationMode === 'DAILY' ? 'FC Lunas Kunjungan Hari Ini' : 'FC Lunas Kunjungan Bulanan'}
            </span>
            <div className="flex items-baseline space-x-1">
              <span 
                style={{ backgroundColor: "#ffd2f4", borderColor: "#ee8bde" }} 
                className="text-xl font-black text-slate-900 font-mono px-2 py-0.5 rounded border block"
              >
                {summaryStats.unitsMeetingVisits}
              </span>
              <div 
                style={{ backgroundColor: "#f7dff7", borderColor: "#f0a1eb" }} 
                className="w-2 h-2 rounded-full border inline-block ml-1"
              />
              <span className="text-xs text-slate-400 font-bold font-sans">/ {unitsTargetStatus.filter(u => u.actualVisitsCount > 0).length || 0} FC aktif</span>
            </div>
            <span className="text-[10px] text-slate-500 font-sans block">
              Mencapai <span className="font-bold font-mono">{evaluationMode === 'DAILY' ? '15+' : '300+'}</span> Kunjungan
            </span>
          </div>
          <div className="bg-indigo-50 p-3.5 rounded-2xl border border-indigo-100 text-indigo-700 shrink-0">
            <span style={{ color: "#af4fae" }}>
              <UserCheck className="w-6 h-6" />
            </span>
          </div>
        </div>

      </div>

      {/* EVALUATION CONTROLS & DATE FILTER BAR */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4">
        
        {/* Date Selector or Monthly Selector to Evaluate Visits */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="text-xs font-extrabold uppercase text-slate-800 tracking-wider whitespace-nowrap flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#00529C]"></span>
            Evaluasi RKA:
          </div>
          
          {/* Toggle Switches */}
          <div className="flex bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              onClick={() => {
                setEvaluationMode('DAILY');
              }}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                evaluationMode === 'DAILY'
                  ? 'bg-[#00529C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Harian
            </button>
            <button
              onClick={() => {
                setEvaluationMode('WEEKLY');
              }}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                evaluationMode === 'WEEKLY'
                  ? 'bg-[#00529C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Mingguan
            </button>
            <button
              onClick={() => {
                setEvaluationMode('MONTHLY');
              }}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                evaluationMode === 'MONTHLY'
                  ? 'bg-[#00529C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Bulanan
            </button>
          </div>
          
          {evaluationMode === 'DAILY' && (
            <div className="flex items-center gap-2 flex-wrap">
              {/* Native Date Input */}
              <input 
                type="date" 
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  const day = new Date(e.target.value).getDate();
                  if (!isNaN(day)) {
                    setSelectedWeek(weeksMeta.getWeekForDay(day) as 1 | 2 | 3 | 4);
                  }
                }}
                className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-[#00529C] outline-none cursor-pointer"
              />

              {/* Quick selector options from existing visit dates */}
              {uniqueVisitDates.length > 0 && (
                <select
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    const day = new Date(e.target.value).getDate();
                    if (!isNaN(day)) {
                      setSelectedWeek(weeksMeta.getWeekForDay(day) as 1 | 2 | 3 | 4);
                    }
                  }}
                  className="bg-blue-50 border border-blue-100 px-3 py-1.5 rounded-xl text-xs font-bold text-[#00529C] focus:ring-2 focus:ring-[#00529C] outline-none cursor-pointer"
                >
                  <option value="">-- Pilih Tanggal Tersedia --</option>
                  {uniqueVisitDates.slice(0, 10).map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          {evaluationMode === 'WEEKLY' && (
            <div className="flex items-center gap-2 bg-blue-50/70 border border-blue-100/40 px-3 py-1.5 rounded-xl">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Minggu Evaluasi:</span>
              <div className="flex bg-slate-200/50 p-0.5 rounded-lg">
                {([1, 2, 3, 4] as const).map(wk => (
                  <button
                    key={wk}
                    onClick={() => setSelectedWeek(wk)}
                    className={`px-2.5 py-1 rounded text-xs font-black cursor-pointer transition-all ${
                      selectedWeek === wk 
                        ? 'bg-[#00529C] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-800'
                    }`}
                  >
                    M-{wk}
                  </button>
                ))}
              </div>
            </div>
          )}

          {evaluationMode === 'MONTHLY' && (
            <div className="text-xs text-slate-600 font-bold flex items-center gap-2 bg-amber-50 border border-amber-100/70 px-3 py-1.5 rounded-xl">
              <Calendar className="w-4 h-4 text-[#F7941D]" />
              <span>
                Menampilkan Rekapitulasi Bulan <span className="text-[#00529C] uppercase font-black">
                  {monthsList.find(m => m.value === selectedMonth)?.name || `M-${selectedMonth}`} 2026
                </span>
              </span>
            </div>
          )}
        </div>

        {/* SEARCH & FILTERS CONTROLS */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari petugas, kode, unit..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-[#00529C] outline-none text-slate-750 font-semibold"
            />
          </div>
        </div>
      </div>

      {/* HORIZONTAL BADGE FILTERS */}
      <div className="flex flex-wrap items-center gap-2 pb-2">
        <button
          onClick={() => setActiveTab('ALL')}
          className={`px-3 py-2 rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer border ${
            activeTab === 'ALL'
              ? 'bg-[#00529C] text-white border-[#00529C]'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Semua FC ({unitsTargetStatus.length})
        </button>
        <button
          onClick={() => setActiveTab('PAYMENT_ACHIEVED')}
          className={`px-3 py-2 rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer border flex items-center gap-1.5 ${
            activeTab === 'PAYMENT_ACHIEVED'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-emerald-50 text-emerald-800 border-emerald-100 hover:bg-emerald-100/50'
          }`}
        >
          <CheckCircle className="w-3.5 h-3.5" />
          Pembayaran Capai Target ({unitsTargetStatus.filter(u => u.isActivePaymentAchieved).length})
        </button>
        <button
          onClick={() => setActiveTab('PAYMENT_BELOW')}
          className={`px-3 py-2 rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer border flex items-center gap-1.5 ${
            activeTab === 'PAYMENT_BELOW'
              ? 'bg-amber-600 text-white border-amber-600'
              : 'bg-amber-50 text-amber-900 border-amber-100 hover:bg-amber-100/50'
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5" />
          Pembayaran Kurang RKA ({unitsTargetStatus.filter(u => !u.isActivePaymentAchieved).length})
        </button>
        <button
          onClick={() => setActiveTab('VISIT_ACHIEVED')}
          className={`px-3 py-2 rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer border flex items-center gap-1.5 ${
            activeTab === 'VISIT_ACHIEVED'
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-blue-50 text-blue-800 border-blue-100 hover:bg-blue-100/50'
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          {evaluationMode === 'DAILY' ? 'Kunjungan Harian Lolos' : evaluationMode === 'WEEKLY' ? `Kunjungan M-${selectedWeek} Lolos` : 'Kunjungan Bulanan Lolos'} ({unitsTargetStatus.filter(u => u.isActiveVisitsAchieved).length})
        </button>
        <button
          onClick={() => setActiveTab('VISIT_BELOW')}
          className={`px-3 py-2 rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer border flex items-center gap-1.5 ${
            activeTab === 'VISIT_BELOW'
              ? 'bg-rose-600 text-white border-rose-600'
              : 'bg-rose-50 text-[#e11d48] border-rose-100 hover:bg-rose-100/50'
          }`}
        >
          <TrendingDown className="w-3.5 h-3.5" />
          {evaluationMode === 'DAILY' ? 'Kunjungan Hari Ini Kurang' : evaluationMode === 'WEEKLY' ? `Kunjungan M-${selectedWeek} Kurang` : 'Kunjungan Bulanan Kurang'} ({unitsTargetStatus.filter(u => !u.isActiveVisitsAchieved).length})
        </button>
      </div>

      {/* FC CARDS TARGET GRID */}
      <div className="space-y-4">
        {filteredUnits.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-3">
            <Info className="w-12 h-12 text-slate-300 mx-auto" />
            <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Tidak Ada Data Petugas FC</h4>
            <p className="text-slate-500 text-xs max-w-sm mx-auto">
              Tidak ditemukan petugas Field Collector yang memenuhi saringan pencarian atau kriteria status target saat ini.
            </p>
          </div>
        ) : (
          filteredUnits.map((item, index) => {
            const isExpanded = expandedUnitId === item.id;
            
            // Get active card sub-tab configuration
            const domesticActiveTab = domesticTab[item.id] || (evaluationMode === 'DAILY' ? 'DAILY' : evaluationMode === 'WEEKLY' ? 'WEEKLY' : 'MONTHLY');
            const setDomesticActiveTab = (tab: 'DAILY' | 'WEEKLY' | 'MONTHLY') => {
              setDomesticTab(prev => ({ ...prev, [item.id]: tab }));
            };

            return (
              <motion.div
                key={item.id}
                layoutId={`card-target-${item.id}`}
                className={`bg-white rounded-3xl border transition-all ${
                  isExpanded ? 'border-[#00529C] ring-1 ring-[#00529C]/10 shadow-md' : 'border-slate-200/80 hover:border-slate-300 shadow-xs'
                }`}
              >
                {/* CARD BODY COLLAPSED */}
                <div 
                  onClick={() => toggleExpandUnit(item.id)}
                  className="p-5 sm:p-6 cursor-pointer flex flex-col md:flex-row justify-between items-start md:items-center gap-4 select-none"
                >
                  {/* Left Column: Officer Details */}
                  <div className="space-y-1 sm:max-w-xs w-full">
                    <div className="flex items-center space-x-2">
                       <span className="text-[10px] font-black uppercase text-[#00529C] bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-lg font-mono">
                        {item.displayCode}
                      </span>
                      <span className="text-[10px] font-extrabold uppercase text-slate-400 font-sans">
                        UNIT {item.displayName.replace(" PURWAKARTA", "")}
                      </span>
                    </div>
                    <h3 className="font-black text-slate-900 tracking-tight text-sm uppercase">
                      {item.fcName}
                    </h3>
                    <p style={index === 4 ? { color: "#77859e" } : undefined} className="text-slate-450 text-[10px] font-semibold">
                      HP: <span style={index === 4 ? { color: "#77859e" } : undefined} className="font-mono text-slate-600">{item.fcPhone || '-'}</span>
                    </p>
                  </div>

                  {/* Center Column: Dynamic Payment Progress */}
                  <div className="flex-1 w-full space-y-1.5 md:px-4">
                    <div className="flex justify-between items-baseline">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 font-sans flex items-center">
                        {evaluationMode === 'DAILY' ? 'RKA Setoran Hari Ini' : evaluationMode === 'WEEKLY' ? `Kumulatif M-${selectedWeek} (Target ${formatRupiah(item.activePaymentTarget)})` : `RKA Bulanan (Target Rp 150M)`}
                      </span>
                      <span className="text-xs font-black text-slate-800 font-mono">
                        {formatRupiah(item.activePaymentActual)}
                      </span>
                    </div>
                    
                    {/* Progress Bar */}
                    <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden relative border border-slate-200/40">
                      <div 
                        className={`absolute left-0 top-0 bottom-0 rounded-full transition-all duration-500 ${getProgressColor(item.activePaymentProgressPct).bg}`}
                        style={{ width: `${Math.min(item.activePaymentProgressPct, 100)}%` }}
                      />
                    </div>

                    <div className="flex justify-between items-center text-[9px]">
                      <span className={`font-extrabold ${getProgressColor(item.activePaymentProgressPct).text}`}>
                        {item.activePaymentProgressPct.toFixed(1)}% Tercapai
                      </span>
                      {item.isActivePaymentAchieved ? (
                        <span className="font-extrabold text-emerald-600 bg-emerald-50 border border-emerald-100 rounded px-1.5 uppercase font-sans">
                          TERLUNASI (+{formatRupiah(item.activePaymentActual - item.activePaymentTarget)})
                        </span>
                      ) : (
                        <span className="font-bold text-rose-500 font-sans">
                          Sisa RKA: <span className="font-mono font-extrabold">{formatRupiah(item.activeRemainingPayment)}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Visits Progress */}
                  <div className="w-full md:w-52 shrink-0 flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center gap-2 border-t md:border-t-0 md:border-l border-slate-200/60 pt-3 md:pt-0 md:pl-5">
                    
                    <div className="space-y-1 w-full">
                      <div className="flex justify-between items-center md:justify-end md:space-x-2">
                        <span className="text-[10px] font-extrabold uppercase text-slate-400 font-sans">
                          {evaluationMode === 'DAILY' ? `Kunjungan (${selectedDate})` : evaluationMode === 'WEEKLY' ? `Kumulatif M-${selectedWeek}` : `Kumulatif ${monthsList.find(m => m.value === selectedMonth)?.name}`}
                        </span>
                        
                        {/* Status Badge */}
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-lg tracking-wider ${getProgressColor(item.activeVisitsProgressPct).badge}`}>
                          {item.activeVisitsProgressPct >= 99 ? `LUNAS (${Math.ceil(item.activeVisitsTarget)}+)` : `${item.activeVisitsActual}/${Math.ceil(item.activeVisitsTarget)}`}
                        </span>
                      </div>

                      {/* Small inline visit indicators or clean progress bar */}
                      {evaluationMode === 'DAILY' ? (
                        <div className="flex items-center gap-0.5 mt-1 justify-start md:justify-end">
                          {Array.from({ length: 15 }).map((_, idx) => (
                            <div 
                              key={idx} 
                              className={`h-2.5 w-1.5 rounded-sm ${
                                idx < item.activeVisitsActual 
                                  ? 'bg-emerald-500' 
                                  : 'bg-slate-100 border border-slate-200'
                              }`}
                            />
                          ))}
                          {item.activeVisitsActual > 15 && (
                            <span className="text-[9px] font-black text-emerald-600 ml-1">+{item.activeVisitsActual - 15}</span>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1 mt-1">
                          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/40 relative">
                            <div 
                              className={`absolute left-0 top-0 bottom-0 rounded-full transition-all duration-300 ${getProgressColor(item.activeVisitsProgressPct).bg}`}
                              style={{ width: `${Math.min(item.activeVisitsProgressPct, 100)}%` }}
                            />
                          </div>
                          <div className={`text-[8px] font-black text-right ${getProgressColor(item.activeVisitsProgressPct).text}`}>
                            {item.activeVisitsProgressPct.toFixed(1)}% Terpenuhi (Target {Math.ceil(item.activeVisitsTarget)})
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Chevron expansion controller */}
                    <div className="text-slate-400 shrink-0 select-none block md:hidden ml-2">
                      {isExpanded ? <ChevronUp className="w-5 h-5 text-[#00529C]" /> : <ChevronDown className="w-5 h-5" />}
                    </div>
                  </div>

                  {/* Chevron expansion controller for desktop */}
                  <div className="text-slate-400 shrink-0 select-none hidden md:block">
                    {isExpanded ? <ChevronUp className="w-5 h-5 text-[#00529C]" /> : <ChevronDown className="w-5 h-5" />}
                  </div>

                </div>

                {/* EXPANDED SECTION WITH DETAILED RECAP */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25 }}
                      className="border-t border-slate-200 bg-slate-50/50 rounded-b-3xl overflow-hidden"
                    >
                      <div className="p-5 sm:p-6 space-y-6">
                        
                        {/* Domestic Workspace Tab Selector Inside Card */}
                        <div className="flex border-b border-slate-200/80 pb-0.5 gap-2 flex-wrap">
                          <button
                            onClick={() => setDomesticActiveTab('DAILY')}
                            className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider relative -bottom-px cursor-pointer border-b-2 transition-all ${
                              domesticActiveTab === 'DAILY'
                                ? 'border-[#00529C] text-[#00529C] font-black'
                                : 'border-transparent text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            Kalender Aktivitas Harian
                          </button>
                          <button
                            onClick={() => setDomesticActiveTab('WEEKLY')}
                            className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider relative -bottom-px cursor-pointer border-b-2 transition-all ${
                              domesticActiveTab === 'WEEKLY'
                                ? 'border-[#00529C] text-[#00529C] font-black'
                                : 'border-transparent text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            Analisis Target Mingguan
                          </button>
                          <button
                            onClick={() => setDomesticActiveTab('MONTHLY')}
                            className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider relative -bottom-px cursor-pointer border-b-2 transition-all ${
                              domesticActiveTab === 'MONTHLY'
                                ? 'border-[#00529C] text-[#00529C] font-black'
                                : 'border-transparent text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            Ringkasan RKA Bulanan
                          </button>
                        </div>
                        
                        {/* GRID BASED ON SELECTED DOMESTIC TAB */}
                        {domesticActiveTab === 'DAILY' && (
                          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                            {/* Calendar Grid (Span 3) */}
                            <div className="md:col-span-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                              <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
                                <h4 className="text-xs font-extrabold uppercase text-[#00529C] tracking-wider flex items-center">
                                  <Calendar className="w-4 h-4 mr-1.5 text-[#F7941D]" />
                                  Peta Kegiatan Harian ({monthsList.find(m => m.value === selectedMonth)?.name})
                                </h4>
                                <div className="flex gap-2 text-[8px] font-black uppercase">
                                  <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 bg-emerald-500 rounded-full" /> Lunas</span>
                                  <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 bg-amber-500 rounded-full" /> Sebagian</span>
                                  <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 bg-rose-500 rounded-full" /> Hari Libur</span>
                                </div>
                              </div>

                              {/* Interactive calendar container */}
                              <div className="grid grid-cols-7 gap-1.5 text-center">
                                {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(name => (
                                  <div key={name} className="text-[10px] font-extrabold uppercase text-slate-400 py-1 font-mono">{name}</div>
                                ))}
                                {/* Empty offset slots */}
                                {Array.from({ length: monthDays[0].dayOfWeek }).map((_, i) => (
                                  <div key={`pad-${i}`} className="aspect-square bg-slate-50/30 rounded-lg border border-transparent" />
                                ))}
                                {/* Actual days matching state */}
                                {monthDays.map(day => {
                                  const dayVisitsList = item.monthVisits.filter(v => v.visitDate === day.dateStr);
                                  const cVisits = dayVisitsList.length;
                                  const cPayments = dayVisitsList.reduce((sum, v) => sum + (Number(v.setorPokok) || 0), 0);
                                  
                                  const hitVisits = cVisits >= DAILY_VISIT_TARGET;
                                  const hitPayment = cPayments >= DAILY_PAYMENT_TARGET;
                                  const isSelected = selectedDate === day.dateStr;

                                  let cellBg = 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200';
                                  
                                  if (day.status === 'weekend') {
                                    cellBg = 'bg-slate-100/70 border-slate-200/50 text-slate-400';
                                  } else if (day.status === 'holiday') {
                                    cellBg = 'bg-rose-50 border-rose-100 text-rose-500 hover:bg-rose-100/30';
                                  } else if (cVisits > 0) {
                                    if (hitVisits && hitPayment) {
                                      cellBg = 'bg-emerald-55 bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100/60 font-black';
                                    } else if (hitVisits || hitPayment) {
                                      cellBg = 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100/60 font-bold';
                                    } else {
                                      cellBg = 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100/60';
                                    }
                                  }

                                  if (isSelected) {
                                    cellBg = 'ring-2 ring-[#00529C] border-transparent bg-blue-50/50 text-[#00529C] font-black z-10';
                                  }

                                  return (
                                    <button
                                      key={day.dateStr}
                                      onClick={() => {
                                        setSelectedDate(day.dateStr);
                                        setSelectedWeek(weeksMeta.getWeekForDay(day.dayNum) as 1 | 2 | 3 | 4);
                                      }}
                                      title={`${day.dateStr}: ${day.label}\nKunjungan: ${cVisits}, Setoran: ${formatRupiah(cPayments)}`}
                                      className={`aspect-square flex flex-col justify-between p-1.5 rounded-xl border text-left cursor-pointer transition-all relative ${cellBg}`}
                                    >
                                      <span className="text-[10px] font-black">{day.dayNum}</span>
                                      
                                      {/* Indicator icons */}
                                      {cVisits > 0 && (
                                        <div className="flex gap-0.5 justify-end mt-1">
                                          <span className={`h-1.5 w-1.5 rounded-full ${hitVisits ? 'bg-emerald-500' : 'bg-blue-500'}`} />
                                          {cPayments > 0 && (
                                            <span className={`h-1.5 w-1.5 rounded-full ${hitPayment ? 'bg-amber-500' : 'bg-orange-400'}`} />
                                          )}
                                        </div>
                                      )}
                                      
                                      {day.status === 'holiday' && (
                                        <div className="w-1 h-1 rounded-full bg-rose-500 absolute top-1 right-1" title={day.label} />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                            
                            {/* Day metrics status report (Span 2) */}
                            <div className="md:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
                              <div className="space-y-4">
                                <h4 className="text-xs font-extrabold uppercase text-indigo-900 tracking-wider border-b border-slate-100 pb-2.5 flex items-center">
                                  <UserCheck className="w-4 h-4 mr-1 text-indigo-700" />
                                  Evaluasi Hari: {selectedDate}
                                </h4>
                                
                                <div className="space-y-3.5">
                                  {/* Visits row */}
                                  <div className="space-y-1.5">
                                    <div className="flex justify-between text-xs font-bold">
                                      <span className="text-slate-500">Kunjungan Selesai:</span>
                                      <span className="font-mono text-slate-800">{item.dailyVisitsActual} / 15 Nasabah</span>
                                    </div>
                                    <div className="h-3 w-full bg-slate-150 rounded-full overflow-hidden border border-slate-200/40 relative">
                                      <div 
                                        style={{ width: `${Math.min(item.dailyVisitsProgressPct, 100)}%` }}
                                        className={`absolute left-0 top-0 bottom-0 rounded-full ${getProgressColor(item.dailyVisitsProgressPct).bg}`} 
                                      />
                                    </div>
                                  </div>

                                  {/* Payments row */}
                                  <div className="space-y-1.5">
                                    <div className="flex justify-between text-xs font-bold">
                                      <span className="text-slate-500">Setoran Pokok Hari Ini:</span>
                                      <span className="font-mono text-slate-800">{formatRupiah(item.dailyPaymentActual)} / 5M</span>
                                    </div>
                                    <div className="h-3 w-full bg-slate-150 rounded-full overflow-hidden border border-slate-200/40 relative">
                                      <div 
                                        style={{ width: `${Math.min(item.dailyPaymentProgressPct, 100)}%` }}
                                        className={`absolute left-0 top-0 bottom-0 rounded-full ${getProgressColor(item.dailyPaymentProgressPct).bg}`} 
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <div className="border-t border-slate-150 pt-3">
                                {item.isDailyVisitsAchieved && item.isDailyPaymentAchieved ? (
                                  <div className="bg-emerald-50 border border-emerald-150/70 p-3 rounded-xl flex items-start space-x-2 text-emerald-800">
                                    <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                                    <div>
                                      <p className="text-[10px] font-black uppercase tracking-wider">PRESTASI HARIAN TERPENUHI</p>
                                      <p className="text-[9px] text-emerald-700/80 leading-relaxed mt-0.5">
                                        Luar biasa! FC berhasil mencapai standar harian nasional (15 kunjungan & Rp 5,000,000 pembayaran).
                                      </p>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="bg-slate-50 border border-slate-200/60 p-3 rounded-xl flex items-start space-x-2 text-slate-700">
                                    <Info className="w-5 h-5 text-[#00529C] shrink-0 mt-0.5" />
                                    <div>
                                      <p className="text-[10px] font-black uppercase text-slate-600 tracking-wider">EVALUASI OPERASIONAL HARIAN</p>
                                      <p className="text-[9.5px] text-slate-500 leading-relaxed mt-0.5">
                                        Petugas membutuhkan {item.remainingDailyVisits} kunjungan & {formatRupiah(item.remainingDailyPayment)} setoran untuk melunasi kuota harian.
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {domesticActiveTab === 'WEEKLY' && (
                          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                            <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
                              <h4 className="text-xs font-extrabold uppercase text-[#00529C] tracking-wider flex items-center">
                                <Target className="w-4 h-4 mr-1.5 text-[#F7941D]" />
                                Analisis Target Kumulatif Mingguan (Penanda Batas Hari Jumat)
                              </h4>
                              <span className="text-[9px] font-black bg-[#00529C]/10 text-[#00529C] py-0.5 px-2 rounded-md font-mono">2026 MTD</span>
                            </div>

                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs border-collapse font-sans">
                                <thead>
                                  <tr className="border-b border-slate-200 text-[10px] text-slate-400 uppercase font-black">
                                    <th className="py-2.5 px-3">Minggu Ke-</th>
                                    <th className="py-2.5 px-3">Hari Kerja</th>
                                    <th className="py-2.5 px-3 text-right">Target Kunjungan (Kumulatif)</th>
                                    <th className="py-2.5 px-3 text-right">Capaian Kunjungan</th>
                                    <th className="py-2.5 px-3 text-right">Target Setoran (Kumulatif)</th>
                                    <th className="py-2.5 px-3 text-right">Capaian Setoran</th>
                                    <th className="py-2.5 px-3 text-center">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {([1, 2, 3, 4] as const).map(wk => {
                                    const met = weeksMeta.weeks[wk];
                                    const actVisits = item.cumWeeksActual[wk].visitsCount;
                                    const actPayment = item.cumWeeksActual[wk].paymentSum;
                                    const targetVisits = met.visitsTargetCum;
                                    const targetPayment = met.paymentTargetCum;
                                    
                                    const visitsPct = (actVisits / targetVisits) * 100;
                                    const paymentPct = (actPayment / targetPayment) * 100;
                                    
                                    const isOverallAchieved = actVisits >= targetVisits && actPayment >= targetPayment;
                                    const isAnyAchieved = actVisits >= targetVisits || actPayment >= targetPayment;

                                    return (
                                      <tr key={wk} className={`hover:bg-slate-50/50 ${selectedWeek === wk ? 'bg-blue-50/40 font-bold' : ''}`}>
                                        <td className="py-3 px-3 font-extrabold text-[#00529C]">Minggu {wk}</td>
                                        <td className="py-3 px-3 text-slate-700 font-extrabold text-xs">
                                          {met.workdaysCount} Hari Kerja
                                        </td>
                                        <td className="py-3 px-3 text-right font-mono text-slate-500">
                                          {Math.ceil(targetVisits)} Nasabah
                                        </td>
                                        <td className="py-3 px-3 text-right">
                                          <span className={`font-mono font-black ${actVisits >= targetVisits ? 'text-emerald-600' : 'text-slate-800'}`}>
                                            {actVisits} Nasabah
                                          </span>
                                          <span className={`text-[9.5px] block font-extrabold ${getProgressColor(visitsPct).text}`}>({visitsPct.toFixed(1)}%)</span>
                                        </td>
                                        <td className="py-3 px-3 text-right font-mono text-slate-500">
                                          {formatRupiah(targetPayment)}
                                        </td>
                                        <td className="py-3 px-3 text-right">
                                          <span className={`font-mono font-black ${actPayment >= targetPayment ? 'text-emerald-700' : 'text-slate-800'}`}>
                                            {formatRupiah(actPayment)}
                                          </span>
                                          <span className={`text-[9.5px] block font-extrabold ${getProgressColor(paymentPct).text}`}>({paymentPct.toFixed(1)}%)</span>
                                        </td>
                                        <td className="py-3 px-3 text-center">
                                          <span className={`inline-block px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider ${
                                            getProgressColor(isOverallAchieved ? 100 : isAnyAchieved ? 85 : 50).badge
                                          }`}>
                                            {isOverallAchieved ? 'Lunas RKA' : isAnyAchieved ? 'Sebagian' : 'Kurang'}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {domesticActiveTab === 'MONTHLY' && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {/* Card 1: Visit metrics */}
                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                              <h4 className="text-xs font-extrabold uppercase text-[#00529C] tracking-wider border-b border-slate-100 pb-2.5 flex items-center">
                                <ClipboardCheck className="w-4 h-4 mr-1 text-[#F7941D]" />
                                Rekap Kunjungan MTD (300)
                              </h4>
                              <div className="space-y-4">
                                <div className="flex justify-between items-baseline">
                                  <span className="text-[10px] uppercase font-bold text-slate-400">Total Kunjungan</span>
                                  <span className="font-mono text-sm font-black text-slate-800">{item.monthlyVisitsActual} Nasabah</span>
                                </div>
                                <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/40 relative">
                                  <div 
                                    style={{ width: `${Math.min(item.visitsProgressPct, 100)}%` }}
                                    className={`absolute left-0 top-0 bottom-0 rounded-full ${getProgressColor(item.visitsProgressPct).bg}`} 
                                  />
                                </div>
                                <div className="flex justify-between items-center text-[10px]">
                                  <span className={`font-extrabold ${getProgressColor(item.visitsProgressPct).text}`}>{item.visitsProgressPct.toFixed(1)}% Tercapai</span>
                                  {!item.isVisitsAchieved && (
                                    <span className="font-bold text-rose-500">Kurang: {item.remainingVisits} Nasabah</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Card 2: Payment metrics */}
                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                              <h4 className="text-xs font-extrabold uppercase text-emerald-805 text-emerald-800 tracking-wider border-b border-slate-100 pb-2.5 flex items-center">
                                <DollarSign className="w-4 h-4 mr-1 text-emerald-600" />
                                Rekap Pembayaran MTD (150M)
                              </h4>
                              <div className="space-y-4">
                                <div className="flex justify-between items-baseline">
                                  <span className="text-[10px] uppercase font-bold text-slate-400">Realisasi Setor Pokok</span>
                                  <span className="font-mono text-sm font-black text-slate-800 text-[#10b981]">{formatRupiah(item.monthlyPaymentActual)}</span>
                                </div>
                                <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/40 relative">
                                  <div 
                                    style={{ width: `${Math.min(item.paymentProgressPct, 100)}%` }}
                                    className={`absolute left-0 top-0 bottom-0 rounded-full ${getProgressColor(item.paymentProgressPct).bg}`} 
                                  />
                                </div>
                                <div className="flex justify-between items-center text-[10px]">
                                  <span className={`font-extrabold ${getProgressColor(item.paymentProgressPct).text}`}>{item.paymentProgressPct.toFixed(1)}% Tercapai</span>
                                  {!item.isPaymentAchieved && (
                                    <span className="font-bold text-rose-500">Sisa: {formatRupiah(item.remainingPayment)}</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Card 3: Productivity analysis & Consistency warning */}
                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
                              <div className="space-y-3">
                                <h4 className="text-xs font-extrabold uppercase text-[#00529C] tracking-wider border-b border-slate-100 pb-2.5 flex items-center">
                                  <Users className="w-4 h-4 mr-1.5 text-[#F7941D]" />
                                  Konsistensi & Produktivitas
                                </h4>
                                
                                <div className="space-y-2 text-xs">
                                  <div className="flex justify-between font-bold text-slate-500">
                                    <span>Aktif di Lapangan:</span>
                                    <span className="text-slate-800 font-mono font-black">{item.workdaysCoveredCount} / {item.totalWorkdaysThisMonth} Hari Kerja</span>
                                  </div>
                                  <div className="flex justify-between font-bold text-slate-500">
                                    <span>Rasio Effisiensi:</span>
                                    <span className="text-slate-850 font-mono font-black">{item.consistencyPct.toFixed(0)}% Efektif</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* LIST OF VISITED NASABAH matching domestic selection */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                          <h4 className="text-xs font-extrabold uppercase text-slate-900 tracking-wider flex items-center border-b border-slate-100 pb-2.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 mr-2"></span>
                            {domesticActiveTab === 'DAILY' ? `Daftar Nasabah Yang Dikunjungi Tanggal ${selectedDate}` : domesticActiveTab === 'WEEKLY' ? `Daftar Nasabah Yang Dikunjungi Bounded Minggu Ke-${selectedWeek}` : `Daftar Nasabah Yang Dikunjungi Bulan ${monthsList.find(m => m.value === selectedMonth)?.name}`}
                          </h4>
                          
                          {(() => {
                            const activeVisitsList = domesticActiveTab === 'DAILY' 
                              ? item.dailyVisits 
                              : domesticActiveTab === 'WEEKLY'
                                ? item.monthVisits.filter(v => {
                                    const day = new Date(v.visitDate).getDate();
                                    return !isNaN(day) && weeksMeta.getWeekForDay(day) === selectedWeek;
                                  })
                                : item.monthVisits;

                            if (activeVisitsList.length === 0) {
                              return (
                                <div className="p-6 text-center text-slate-400 text-xs text-slate-450 font-medium">
                                  Belum ada aktivitas kunjungan yang tercatat untuk konteks filter terpilih.
                                </div>
                              );
                            }

                            return (
                              <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                  <thead>
                                    <tr className="border-b border-slate-100 text-[10px] text-slate-400 uppercase font-black tracking-wider">
                                      <th className="py-2.5 px-3">Tanggal</th>
                                      <th className="py-2.5 px-3">Nama Debitur</th>
                                      <th className="py-2.5 px-3">No. Rekening</th>
                                      <th className="py-2.5 px-3">Alamat</th>
                                      <th className="py-2.5 px-3 text-right">Outstanding (OS)</th>
                                      <th className="py-2.5 px-3 text-right">Setor Pokok</th>
                                      <th className="py-2.5 px-3">Keterangan / Hasil</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 text-slate-700 font-semibold">
                                    {activeVisitsList.map((visit) => (
                                      <tr key={visit.id} className="hover:bg-slate-50/50">
                                        <td className="py-2.5 px-3 text-slate-400 font-mono text-[10.5px]">{visit.visitDate}</td>
                                        <td className="py-2.5 px-3 text-slate-900 font-bold">{visit.customerName}</td>
                                        <td className="py-2.5 px-3 text-slate-450 font-mono text-[10.5px]">{visit.accountNumber || '-'}</td>
                                        <td className="py-2.5 px-3 text-slate-450 max-w-xs truncate" title={visit.address}>{visit.address || '-'}</td>
                                        <td className="py-2.5 px-3 text-right font-mono">{formatRupiah(visit.outstanding)}</td>
                                        <td className={`py-2.5 px-3 text-right font-mono font-bold ${visit.setorPokok > 0 ? 'text-[#10b981]' : 'text-slate-400'}`}>
                                          {formatRupiah(visit.setorPokok)}
                                        </td>
                                        <td className="py-2.5 px-3">
                                          <span className={`inline-block px-2 py-0.5 rounded text-[10.5px] ${
                                            visit.setorPokok > 0 
                                              ? 'bg-emerald-50 text-emerald-800 font-black' 
                                              : 'bg-slate-100 text-slate-500'
                                          }`}>
                                            {visit.remarks || (visit.setorPokok > 0 ? 'Lunas Bayar' : 'Selesai')}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            );
                          })()}
                        </div>

                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

              </motion.div>
            );
          })
        )}
      </div>

    </motion.div>
  );
}
