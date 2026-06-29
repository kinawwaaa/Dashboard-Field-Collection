import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, Activity, CheckCircle, Search, Printer, 
  MapPin, AlertTriangle, Plus, Trash2, HelpCircle 
} from 'lucide-react';
import { FCVisit } from '../App';
import { UnitFC, UNIT_CODES } from '../data';
import { doc, setDoc, deleteDoc, getDocs, collection } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';

const getTodayDateStr = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getIndoTodayLabel = (dateStr: string): string => {
  if (dateStr !== getTodayDateStr()) return dateStr;
  const d = new Date();
  const indonesianMonths = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  return `Hari Ini (${d.getDate()} ${indonesianMonths[d.getMonth()]})`;
};

const getIndoTodayLabelFull = (dateStr: string): string => {
  if (dateStr !== getTodayDateStr()) return dateStr;
  const d = new Date();
  const indonesianMonths = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  return `Hari Ini (${d.getDate()} ${indonesianMonths[d.getMonth()]} ${d.getFullYear()})`;
};

interface UnifiedVisitsWorkspaceProps {
  units: UnitFC[];
  setUnits: React.Dispatch<React.SetStateAction<UnitFC[]>>;
  visits: Record<string, FCVisit[]>;
  setVisits: React.Dispatch<React.SetStateAction<Record<string, FCVisit[]>>>;
  filterUnitId: string;
  setFilterUnitId: (id: string) => void;
  formUnitId: string;
  setFormUnitId: (id: string) => void;
  formSetorPokok: string;
  setFormSetorPokok: (val: string) => void;
  getUnitDisplayInfo: (unit: UnitFC) => { code: string; cleanName: string };
  formatRupiah: (val: number) => string;
  setCurrentView: (view: 'landing' | 'dashboard' | 'unit-list' | 'unit-visits' | 'workspace-menu' | 'pipeline-lw325' | 'ranking-fc') => void;
}

export const UnifiedVisitsWorkspace: React.FC<UnifiedVisitsWorkspaceProps> = ({
  units,
  setUnits,
  visits,
  setVisits,
  filterUnitId,
  setFilterUnitId,
  formUnitId,
  setFormUnitId,
  formSetorPokok,
  setFormSetorPokok,
  getUnitDisplayInfo,
  formatRupiah,
  setCurrentView,
}) => {
  // Form input states (encapsulated locally inside the component)
  const [formName, setFormName] = useState("");
  const [formAccount, setFormAccount] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formOutstanding, setFormOutstanding] = useState("");
  const [formPipeline, setFormPipeline] = useState("");
  const [formDate, setFormDate] = useState(getTodayDateStr());
  const [formError, setFormError] = useState("");
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  // Local state controls for editing plans
  const [editingVisit, setEditingVisit] = useState<FCVisit | null>(null);
  const [editSetorPokok, setEditSetorPokok] = useState("");
  const [editBunga, setEditBunga] = useState("");
  const [editRemarks, setEditRemarks] = useState("");
  const [editError, setEditError] = useState("");
  
  // Local table keyword search query state
  const [localSearch, setLocalSearch] = useState("");
  // Local table date filter state
  const [filterDate, setFilterDate] = useState("all");

  // Controls for the Add Rencana Kunjungan Modal (replaced the bulky yellow side panel)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  // Controls for the Export Modal
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  // States of Export filters inside export modal
  const [exportRangeType, setExportRangeType] = useState<"all" | "date" | "month">("all");
  const [selectedExportDate, setSelectedExportDate] = useState("");
  const [selectedExportMonth, setSelectedExportMonth] = useState("2026-06"); // Defaults to June 2026
  const [exportFormat, setExportFormat] = useState<"excel" | "pdf">("excel");

  // Non-blocking iframe-safe modal confirmation states
  const [deletingVisitState, setDeletingVisitState] = useState<FCVisit | null>(null);
  const [isConfirmClearAllOpen, setIsConfirmClearAllOpen] = useState(false);

  // Retrieve flattened list of all visits for filter and search queries
  const allVisits = useMemo(() => {
    const list: (FCVisit & { unitId: string; unitName: string; fcName: string; fcPhone: string; code: string })[] = [];
    const seenUnifiedKeys = new Set<string>();

    Object.entries(visits).forEach(([unitId, visitItems]) => {
      const u = units.find(unit => unit.id === unitId);
      // Skip if the unit/FC is deleted or inactive
      if (!u || u.isDeleted) return;

      const unitName = u.name;
      const fcName = u.fcName;
      const fcPhone = u.fcPhone;
      
      const code = UNIT_CODES[unitId] || "4000";

      (visitItems as FCVisit[]).forEach(item => {
        const uniqueKey = (item.accountNumber && item.accountNumber !== "-")
          ? item.accountNumber.trim()
          : item.customerName.toLowerCase().trim();
        const signature = `${unitId}_${uniqueKey}_${item.visitDate}_${item.isRencana ? "r" : "l"}`;

        if (seenUnifiedKeys.has(signature) || seenUnifiedKeys.has(item.id)) {
          return; // Skip duplicate item
        }
        seenUnifiedKeys.add(signature);
        seenUnifiedKeys.add(item.id);

        list.push({
          ...item,
          unitId,
          unitName,
          fcName,
          fcPhone,
          code
        });
      });
    });

    // Sort visits by putting plans at the top and newly added chronologically first
    return list.sort((a, b) => {
      const aRencana = a.isRencana ? 1 : 0;
      const bRencana = b.isRencana ? 1 : 0;
      if (bRencana !== aRencana) {
        return bRencana - aRencana;
      }

      const getTimestamp = (item: any) => {
        if (!item) return 0;
        if (item.createdAt) {
          if (typeof item.createdAt === "number") return item.createdAt;
          if (typeof item.createdAt === "object" && typeof item.createdAt.seconds === "number") {
            return item.createdAt.seconds * 1000;
          }
          if (typeof item.createdAt.toMillis === "function") {
            return item.createdAt.toMillis();
          }
          const num = Number(item.createdAt);
          if (!isNaN(num)) return num;
        }
        const parts = item.id.split("-");
        if (parts.length > 0) {
          const lastPart = parts[parts.length - 1];
          const parsed = parseInt(lastPart, 10);
          if (!isNaN(parsed) && parsed > 1000000) {
            return parsed;
          }
        }
        return 0;
      };

      // If both are plans, always sort by timestamp descending (newest plans first)
      if (a.isRencana) {
        const tsA = getTimestamp(a);
        const tsB = getTimestamp(b);
        if (tsA !== tsB) {
          return tsB - tsA;
        }
        return b.id.localeCompare(a.id);
      }

      // For realized visits, sort by date descending (newest first)
      const dateComparison = b.visitDate.localeCompare(a.visitDate);

      if (dateComparison !== 0) return dateComparison;

      const tsA = getTimestamp(a);
      const tsB = getTimestamp(b);
      if (tsA !== tsB) {
        return tsB - tsA;
      }

      return b.id.localeCompare(a.id);
    });
  }, [visits, units]);

  // Memoize all unique visit dates present in the records
  const uniqueDates = useMemo(() => {
    const datesSet = new Set<string>();
    allVisits.forEach(v => {
      if (v.visitDate) {
        datesSet.add(v.visitDate);
      }
    });
    // Sort dates descending
    return Array.from(datesSet).sort((a, b) => b.localeCompare(a));
  }, [allVisits]);

  // Memoize all unique visit months present in the records
  const uniqueMonths = useMemo(() => {
    const monthsSet = new Set<string>();
    allVisits.forEach(v => {
      if (v.visitDate) {
        monthsSet.add(v.visitDate.substring(0, 7));
      }
    });
    return Array.from(monthsSet).sort((a, b) => b.localeCompare(a));
  }, [allVisits]);

  // Filtered visits depending on active filterUnitId select, filterDate select, and search string
  const searchedFilteredVisits = useMemo(() => {
    return allVisits.filter(visit => {
      // 1. Filter unit matching
      if (filterUnitId !== "all" && visit.unitId !== filterUnitId) {
        return false;
      }
      // 2. Filter date matching
      if (filterDate !== "all" && visit.visitDate !== filterDate) {
        return false;
      }
      // 3. Keyword query matching (customer name, account number, or remarks)
      const query = localSearch.toLowerCase();
      if (!query) return true;

      return (
        visit.customerName.toLowerCase().includes(query) ||
        visit.accountNumber.toLowerCase().includes(query) ||
        visit.remarks.toLowerCase().includes(query) ||
        visit.unitName.toLowerCase().includes(query) ||
        visit.fcName.toLowerCase().includes(query)
      );
    });
  }, [allVisits, filterUnitId, filterDate, localSearch]);

  const handleOpenAddModal = () => {
    const activeUnits = units.filter(u => !u.isDeleted);
    if (activeUnits.length === 0) {
      setFormError("Tidak ada petugas FC / Unit Kerja yang aktif. Silakan tambahkan Unit Kerja terlebih dahulu.");
      setIsAddModalOpen(true);
      return;
    }

    // Default formUnitId properly based on user's active filter or currently selected unit ID
    if (filterUnitId !== "all" && activeUnits.some(u => u.id === filterUnitId)) {
      setFormUnitId(filterUnitId);
    } else {
      if (!formUnitId || !activeUnits.some(u => u.id === formUnitId)) {
        setFormUnitId(activeUnits[0].id);
      }
    }

    setFormName("");
    setFormAccount("");
    setFormAddress("");
    setFormOutstanding("");
    setFormPipeline("");
    setFormDate(getTodayDateStr());
    setFormError("");
    setIsAddModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const activeUnits = units.filter(u => !u.isDeleted);
    if (activeUnits.length === 0) {
      setFormError("Tidak ada petugas FC / Unit Kerja yang aktif.");
      return;
    }

    // Resolve robust formUnitId selection
    let targetUnitId = formUnitId;
    if (!targetUnitId || !activeUnits.some(u => u.id === targetUnitId)) {
      targetUnitId = activeUnits[0].id;
      setFormUnitId(targetUnitId);
    }

    if (!formName.trim() || !formAddress.trim() || !formOutstanding) {
      setFormError("Kolom bertanda bintang (*) wajib diisi!");
      return;
    }

    const outstandingNum = parseFloat(formOutstanding);
    if (isNaN(outstandingNum) || outstandingNum <= 0) {
      setFormError("Outstanding (OS) harus berupa angka positif!");
      return;
    }

    // New visit block is registered under "Rencana Kunjungan" (Plan Only)
    const newVisit: FCVisit = {
      id: `v-custom-${targetUnitId}-${Date.now()}`,
      customerName: formName.trim(),
      accountNumber: formAccount.trim() || "-",
      address: formAddress.trim(),
      outstanding: outstandingNum,
      setorPokok: 0, // 0 for plan-only
      pipelineType: formPipeline.trim() || "Kupedes", // supply default if empty
      remarks: "", // empty comment for plan-only
      visitDate: formDate || getTodayDateStr(),
      isRencana: true,
      createdAt: Date.now()
    };

    // Propagate visits harian
    setVisits(prev => ({
      ...prev,
      [targetUnitId]: [newVisit, ...(prev[targetUnitId] || [])]
    }));

    // Persist new plan in Cloud Firestore
    setDoc(doc(db, "visits", newVisit.id), {
      ...newVisit,
      unitId: targetUnitId
    }).catch(e => handleFirestoreError(e, OperationType.WRITE, `visits/${newVisit.id}`));

    // Increment visit counters upon logging a plan
    setUnits(prevUnits => prevUnits.map(unit => {
      if (unit.id === targetUnitId) {
        const isToday = formDate === getTodayDateStr();
        return {
          ...unit,
          cumulativeVisits: unit.cumulativeVisits + 1,
          todayVisits: unit.todayVisits + (isToday ? 1 : 0),
        };
      }
      return unit;
    }));

    // Reset local fields
    setFormName("");
    setFormAccount("");
    setFormAddress("");
    setFormOutstanding("");
    setFormPipeline("");
    setFormDate(getTodayDateStr());
    setFormError("");
    setIsAddModalOpen(false);

    // Success notification
    setShowSuccessToast(true);
    setTimeout(() => {
      setShowSuccessToast(false);
    }, 4000);
  };

  // Handler for editing and recording execution progress of rencana kunjungan
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVisit) return;

    const setorPokokNum = parseFloat(editSetorPokok) || 0;
    if (setorPokokNum < 0) {
      setEditError("Nominal Pokok + Alih Tagih tidak boleh negatif!");
      return;
    }

    const bungaNum = editBunga.trim() ? parseFloat(editBunga) : undefined;
    if (bungaNum !== undefined && (isNaN(bungaNum) || bungaNum < 0)) {
      setEditError("Nominal Bunga tidak boleh negatif!");
      return;
    }

    if (!editRemarks.trim()) {
      setEditError("Silakan tulis keterangan/hasil lengkap kunjungan!");
      return;
    }

    // Find the unit id that has this visit
    let foundUnitId = "";
    Object.entries(visits).forEach(([unitId, visitItems]) => {
      if ((visitItems as FCVisit[]).some(v => v.id === editingVisit.id)) {
        foundUnitId = unitId;
      }
    });

    if (!foundUnitId) {
      setEditError("Unit kunjungan tidak diidentifikasi!");
      return;
    }

    // Determine financial impact (only for Pokok + AT per criteria)
    const originalPayment = editingVisit.setorPokok || 0;
    const paymentDiff = setorPokokNum - originalPayment;

    // Update visits list
    setVisits(prev => {
      const updatedList = (prev[foundUnitId] || []).map(v => {
        if (v.id === editingVisit.id) {
          const updatedItem: FCVisit = {
            ...v,
            setorPokok: setorPokokNum,
            remarks: editRemarks.trim(),
            isRencana: false // transitions visit status to COMPLETED (Terlaksana)
          };
          if (bungaNum !== undefined) {
            updatedItem.bunga = bungaNum;
          } else {
            delete updatedItem.bunga;
          }
          return updatedItem;
        }
        return v;
      });
      return {
        ...prev,
        [foundUnitId]: updatedList
      };
    });

    // Write edited visit document to Firestore
    const updatedVisit: FCVisit = {
      ...editingVisit,
      setorPokok: setorPokokNum,
      remarks: editRemarks.trim(),
      isRencana: false,
      unitId: foundUnitId as any
    };
    if (bungaNum !== undefined) {
      updatedVisit.bunga = bungaNum;
    }

    setDoc(doc(db, "visits", editingVisit.id), updatedVisit)
      .catch(e => handleFirestoreError(e, OperationType.WRITE, `visits/${editingVisit.id}`));

    // Update parent counters with money differences (exclusive of interest/bunga)
    setUnits(prevUnits => prevUnits.map(unit => {
      if (unit.id === foundUnitId) {
        const isToday = editingVisit.visitDate === getTodayDateStr();
        return {
          ...unit,
          cumulativePayments: Math.max(0, unit.cumulativePayments + paymentDiff),
          todayPayments: isToday 
            ? Math.max(0, unit.todayPayments + paymentDiff) 
            : unit.todayPayments
        };
      }
      return unit;
    }));

    // Reset modals state
    setEditingVisit(null);
    setEditSetorPokok("");
    setEditBunga("");
    setEditRemarks("");
    setEditError("");

    // Show success notification
    setShowSuccessToast(true);
    setTimeout(() => {
      setShowSuccessToast(false);
    }, 4000);
  };

  const handleDeleteVisitClick = (visitToDelete: FCVisit) => {
    setDeletingVisitState(visitToDelete);
  };

  const confirmDeleteVisit = async () => {
    if (!deletingVisitState) return;
    const visitToDelete = deletingVisitState;
    try {
      // Find the unit id that has this visit
      let foundUnitId = "";
      Object.entries(visits).forEach(([unitId, visitItems]) => {
        if ((visitItems as FCVisit[]).some(v => v.id === visitToDelete.id)) {
          foundUnitId = unitId;
        }
      });

      if (!foundUnitId) {
        console.error("Unit kunjungan tidak diidentifikasi!");
        setDeletingVisitState(null);
        return;
      }

      // Delete from Firestore
      await deleteDoc(doc(db, "visits", visitToDelete.id))
        .catch(e => handleFirestoreError(e, OperationType.DELETE, `visits/${visitToDelete.id}`));

      // Update deleted IDs set in localStorage so mock list doesn't restore it
      const deletedIdsStr = localStorage.getItem("visits_deleted_ids") || "[]";
      try {
        const deletedIds = JSON.parse(deletedIdsStr);
        if (!deletedIds.includes(visitToDelete.id)) {
          deletedIds.push(visitToDelete.id);
          localStorage.setItem("visits_deleted_ids", JSON.stringify(deletedIds));
        }
      } catch (err) {
        console.error("Gagal memperbarui daftar ID terhapus:", err);
      }

      // Update local setVisits
      setVisits(prev => {
        const updatedList = (prev[foundUnitId] || []).filter(v => v.id !== visitToDelete.id);
        return {
          ...prev,
          [foundUnitId]: updatedList
        };
      });

      // Update units metrics
      const originalPayment = visitToDelete.setorPokok || 0;
      setUnits(prevUnits => prevUnits.map(unit => {
        if (unit.id === foundUnitId) {
          const isToday = visitToDelete.visitDate === getTodayDateStr();
          return {
            ...unit,
            cumulativePayments: Math.max(0, unit.cumulativePayments - originalPayment),
            todayPayments: isToday 
              ? Math.max(0, unit.todayPayments - originalPayment) 
              : unit.todayPayments
          };
        }
        return unit;
      }));

    } catch (e) {
      console.error("Gagal menghapus kunjungan:", e);
    } finally {
      setDeletingVisitState(null);
    }
  };

  const handleClearAllVisitsClick = () => {
    setIsConfirmClearAllOpen(true);
  };

  const confirmClearAllVisits = async () => {
    try {
      localStorage.setItem("visits_cleared", "true");
      const visitsColRef = collection(db, "visits");
      const querySnapshot = await getDocs(visitsColRef).catch(e => handleFirestoreError(e, OperationType.GET, "visits"));
      if (querySnapshot && querySnapshot.docs.length > 0) {
        const deletePromises = querySnapshot.docs.map(docSnap => 
          deleteDoc(doc(db, "visits", docSnap.id))
            .catch(e => handleFirestoreError(e, OperationType.DELETE, `visits/${docSnap.id}`))
        );
        await Promise.all(deletePromises);
      }
      
      const clearedVisits: Record<string, FCVisit[]> = {};
      units.forEach(u => {
        clearedVisits[u.id] = [];
      });
      setVisits(clearedVisits);
      localStorage.setItem("fc_visits", JSON.stringify(clearedVisits));

      setUnits(prevUnits => prevUnits.map(unit => ({
        ...unit,
        cumulativePayments: 0,
        todayPayments: 0
      })));

    } catch (e) {
      console.error("Gagal mengosongkan data kunjungan:", e);
    } finally {
      setIsConfirmClearAllOpen(false);
    }
  };

  const handlePerformExport = () => {
    // 1. Filter visits based on criteria
    let filtered = [...allVisits];

    // Filter by date range type
    let exportLabel = "KESELURUHAN";
    let targetDate = selectedExportDate || (uniqueDates[0] || getTodayDateStr());
    let targetMonth = selectedExportMonth || "2026-06";

    if (exportRangeType === "date") {
      filtered = filtered.filter(v => v.visitDate === targetDate);
      exportLabel = `TANGGAL ${targetDate}`;
    } else if (exportRangeType === "month") {
      filtered = filtered.filter(v => v.visitDate.startsWith(targetMonth));
      // Format label for display (e.g. "Juni 2026")
      const monthNames: Record<string, string> = {
        "01": "Januari", "02": "Februari", "03": "Maret", "04": "April",
        "05": "Mei", "06": "Juni", "07": "Juli", "08": "Agustus",
        "09": "September", "10": "Oktober", "11": "November", "12": "Desember"
      };
      const [yy, mm] = targetMonth.split("-");
      const name = monthNames[mm] || mm;
      exportLabel = `BULAN ${name.toUpperCase()} ${yy}`;
    }

    // Filter by unit if requested or matching UI saring
    if (filterUnitId !== "all") {
      filtered = filtered.filter(v => v.unitId === filterUnitId);
      const u = units.find(unit => unit.id === filterUnitId);
      if (u) {
        exportLabel += ` - UNIT ${u.name.replace(" PURWAKARTA", "").toUpperCase()}`;
      }
    }

    if (filtered.length === 0) {
      alert("Tidak ada data kunjungan pada rentang filter ini untuk diekspor.");
      return;
    }

    if (exportFormat === "excel") {
      // 1. Calculate General KPIs for selection
      const totalVisits = filtered.length;
      const totalExecuted = filtered.filter(v => !v.isRencana).length;
      const totalSetoranAll = filtered.reduce((sum, v) => sum + (v.setorPokok || 0), 0);
      const totalOutstandingAll = filtered.reduce((sum, v) => sum + (v.outstanding || 0), 0);

      // 2. Performance and Collections of Active FCs in current selection
      const activeUnitsList = units.filter(u => !u.isDeleted);
      const fcPerformanceList = activeUnitsList.map(unit => {
        const fcVisits = filtered.filter(v => v.unitId === unit.id);
        const fcExecutedVisits = fcVisits.filter(v => !v.isRencana);
        const fcTotalSetoran = fcVisits.reduce((sum, v) => sum + (v.setorPokok || 0), 0);
        
        let rank: 'A' | 'B' | 'C' | 'D' = 'D';
        if (fcTotalSetoran > 150000000) rank = 'A';
        else if (fcTotalSetoran >= 100000000) rank = 'B';
        else if (fcTotalSetoran >= 50000000) rank = 'C';

        return {
          fcName: unit.fcName,
          unitName: unit.name.replace(" PURWAKARTA", ""),
          code: UNIT_CODES[unit.id] || "4000",
          visitCount: fcVisits.length,
          executedCount: fcExecutedVisits.length,
          totalSetoran: fcTotalSetoran,
          rank
        };
      }).sort((a, b) => b.totalSetoran - a.totalSetoran);

      const maxFCPayment = Math.max(...fcPerformanceList.map(item => item.totalSetoran), 1);

      // 3. Daily Payment Trend
      const uniqueExportDates = Array.from(new Set(filtered.map(v => v.visitDate))).sort();
      const dailyTrendList = uniqueExportDates.map(dateStr => {
        const dateVisits = filtered.filter(v => v.visitDate === dateStr);
        const totalSetor = dateVisits.reduce((sum, v) => sum + (v.setorPokok || 0), 0);
        return {
          date: dateStr,
          totalSetor,
          visitCount: dateVisits.length
        };
      });

      const maxDayPayment = Math.max(...dailyTrendList.map(item => item.totalSetor), 1);

      // 4. Raw Payments dataset
      const paymentVisits = filtered.filter(v => (v.setorPokok || 0) > 0);

      // 5. Generate Multi-Sheet Workbook using SheetJS (XLSX)
      const wb = XLSX.utils.book_new();

      // Sheet 1 Data: grafik total pembayaran (AOA format)
      const sheet1Data: any[][] = [
        ["PT BANK RAKYAT INDONESIA (PERSERO) Tbk"],
        ["CABANG PURWAKARTA - MONITORING FIELD COLLECTION"],
        ["GRAFIK KERJA KOLEKTIF & TOTAL PEMBAYARAN"],
        [`Filter / Periode Cetak: ${exportLabel}`],
        [],
        ["RINGKASAN EKSEKUTIF / KPI KOLEKTIF"],
        ["Indikator Kinerja", "Nilai / Jumlah", "Persentase / Info", "Catatan Kinerja"],
        ["Total Realisasi Setoran Hasil", formatRupiah(totalSetoranAll), "100%", "Akumulasi pembayaran yang berhasil ditagih"],
        ["Total Rencana & Realisasi Kunjungan", totalVisits, "-", "Total keseluruhan agenda visit"],
        ["Kunjungan Terlaksana (Realisasi)", totalExecuted, `${totalVisits ? ((totalExecuted / totalVisits) * 100).toFixed(1) : 0}%`, "Total visit berstatus Kunjungan Selesai"],
        ["Total Outstanding Debitur Kelolaan", formatRupiah(totalOutstandingAll), "-", "Kekuatan OS portofolio sasaran"],
        [],
        ["TREN REALISASI PEMBAYARAN HARIAN (GRAFIK KERJA KOLEKTIF)"],
        ["Tanggal Pembayaran", "Jumlah Kunjungan", "Total Realisasi Pembayaran (Rp)", "Persentase Kontribusi (%)", "Visual Tren Grafik"]
      ];

      dailyTrendList.forEach(day => {
        const pct = (day.totalSetor / maxDayPayment) * 100;
        
        // Solid vertical unicode height comparison character representation
        let barChar = " ";
        if (pct >= 85) barChar = "█";
        else if (pct >= 70) barChar = "▇";
        else if (pct >= 55) barChar = "▆";
        else if (pct >= 40) barChar = "▅";
        else if (pct >= 25) barChar = "▄";
        else if (pct >= 12) barChar = "▃";
        else if (pct >= 5) barChar = "▂";
        else barChar = " ";
        const trendCharString = barChar.repeat(15);

        sheet1Data.push([
          day.date,
          day.visitCount,
          formatRupiah(day.totalSetor),
          parseFloat(pct.toFixed(2)),
          `${trendCharString} ${pct.toFixed(1)}%`
        ]);
      });

      // 3b. Append a magnificent 2D Cell-Based Column Chart for Daily Trend
      sheet1Data.push([]);
      sheet1Data.push(["█ CHART VISUALISASI KOLOM (2D COLUMN CHART TREN PEMBAYARAN HARIAN)"]);
      sheet1Data.push(["Tinggi bar (██) merepresentasikan kontribusi pembayaran harian terhadap setoran maksimum"]);
      sheet1Data.push([]);

      for (let level = 10; level >= 1; level--) {
        const rowLabel = `    ${level * 10}% | `;
        const rowCells = [rowLabel];
        dailyTrendList.forEach(day => {
          const pct = (day.totalSetor / maxDayPayment) * 100;
          const blocks = Math.round(pct / 10);
          if (blocks >= level) {
            rowCells.push("   ████   ");
          } else {
            rowCells.push("");
          }
        });
        sheet1Data.push(rowCells);
      }

      const axisLineRow = ["        +"];
      dailyTrendList.forEach(() => axisLineRow.push("----------"));
      sheet1Data.push(axisLineRow);

      const axisLabelRow = ["  Tanggal |"];
      dailyTrendList.forEach(day => {
        const parts = day.date.split("-");
        const dayLabel = parts.length === 3 ? `${parts[2]}/${parts[1]}` : day.date;
        axisLabelRow.push(`  ${dayLabel}  `);
      });
      sheet1Data.push(axisLabelRow);
      sheet1Data.push([]);

      const ws1 = XLSX.utils.aoa_to_sheet(sheet1Data);
      ws1['!cols'] = [
        { wch: 35 }, // Indikator / Tanggal
        { wch: 20 }, // Nilai / Jumlah Kunjungan
        { wch: 30 }, // Info / Total Rupiah
        { wch: 25 }, // Persentase %
        { wch: 40 }  // Visual Tren
      ];

      // Sheet 1b Data: grafik komparasi unit (AOA format representasi bento bar chart)
      const unitPerformanceExport = activeUnitsList.map(unit => {
        const fcVisits = filtered.filter(v => v.unitId === unit.id);
        const fcTotalSetoran = fcVisits.reduce((sum, v) => sum + (v.setorPokok || 0), 0);
        return {
          unitName: unit.name.replace(" PURWAKARTA", ""),
          code: UNIT_CODES[unit.id] || "4000",
          fcName: unit.fcName,
          totalSetoran: fcTotalSetoran
        };
      }).sort((a, b) => b.totalSetoran - a.totalSetoran);

      const maxUnitPayment = Math.max(...unitPerformanceExport.map(item => item.totalSetoran), 1);

      const sheetGrafikUnitData: any[][] = [
        ["PT BANK RAKYAT INDONESIA (PERSERO) Tbk"],
        ["CABANG PURWAKARTA - MONITORING FIELD COLLECTION"],
        ["GRAFIK KOMPARASI TOTAL SETORAN PER UNIT KERJA"],
        [`Filter / Periode Cetak: ${exportLabel}`],
        [],
        ["SUMMARY KINERJA AREA (KOMPARASI UNIT)"],
        ["Metrik Unit", "Unit Terkait", "Total Setoran (Rp)", "Keterangan"],
        ["Unit Penyetoran Tertinggi (Max)", unitPerformanceExport[0]?.unitName || "-", formatRupiah(unitPerformanceExport[0]?.totalSetoran || 0), "Puncak setoran di cabang saat ini"],
        ["Rata-Rata Penyetoran per Unit", "Unit Rata-rata", formatRupiah(totalSetoranAll / (activeUnitsList.length || 1)), "Rata-rata kinerja sebaran unit kerja"],
        [],
        ["KOMPARASI DISTRIBUSI SETORAN (GRAFIK UNIT JUNI 2026)"],
        ["Rank", "Nama Unit Kerja", "Kode Unit", "Petugas FC (Penagih)", "Total Setoran Hasil (Rp)", "Persentase Kontribusi (%)", "Visual Rentang Grafik Komparasi"]
      ];

      unitPerformanceExport.forEach((item, index) => {
        const pct = totalSetoranAll > 0 ? (item.totalSetoran / totalSetoranAll) * 100 : 0;
        const normalizedBarPercent = maxUnitPayment > 0 ? (item.totalSetoran / maxUnitPayment) * 100 : 0;
        
        let barChar = " ";
        if (normalizedBarPercent >= 85) barChar = "█";
        else if (normalizedBarPercent >= 70) barChar = "▇";
        else if (normalizedBarPercent >= 55) barChar = "▆";
        else if (normalizedBarPercent >= 40) barChar = "▅";
        else if (normalizedBarPercent >= 25) barChar = "▄";
        else if (normalizedBarPercent >= 12) barChar = "▃";
        else if (normalizedBarPercent >= 5) barChar = "▂";
        else barChar = " ";
        const barCharString = barChar.repeat(15);
        
        sheetGrafikUnitData.push([
          index + 1,
          item.unitName,
          item.code,
          item.fcName,
          formatRupiah(item.totalSetoran),
          parseFloat(pct.toFixed(2)),
          `${barCharString} ${normalizedBarPercent.toFixed(1)}%`
        ]);
      });

      // 4b. Append a magnificent 2D Cell-Based Column Chart for Unit Performance comparison
      sheetGrafikUnitData.push([]);
      sheetGrafikUnitData.push(["█ CHART VISUALISASI KOLOM (2D COLUMN CHART KOMPARASI TOTAL SETORAN UNIT)"]);
      sheetGrafikUnitData.push(["Tinggi bar (██) merepresentasikan performa relatif antar Unit Kerja"]);
      sheetGrafikUnitData.push([]);

      for (let level = 10; level >= 1; level--) {
        const rowLabel = `    ${level * 10}% | `;
        const rowCells = [rowLabel];
        unitPerformanceExport.forEach(item => {
          const pct = (item.totalSetoran / maxUnitPayment) * 100;
          const blocks = Math.round(pct / 10);
          if (blocks >= level) {
            rowCells.push("   ████   ");
          } else {
            rowCells.push("");
          }
        });
        sheetGrafikUnitData.push(rowCells);
      }

      const axisUnitLineRow = ["        +"];
      unitPerformanceExport.forEach(() => axisUnitLineRow.push("----------"));
      sheetGrafikUnitData.push(axisUnitLineRow);

      const axisUnitLabelRow = ["     Unit |"];
      unitPerformanceExport.forEach(item => {
        const compactUnitName = item.unitName.substring(0, 6).toUpperCase();
        axisUnitLabelRow.push(`  ${compactUnitName}  `);
      });
      sheetGrafikUnitData.push(axisUnitLabelRow);
      sheetGrafikUnitData.push([]);

      const wsGrafikUnit = XLSX.utils.aoa_to_sheet(sheetGrafikUnitData);
      wsGrafikUnit['!cols'] = [
        { wch: 8 },   // Rank
        { wch: 25 },  // Unit Name
        { wch: 12 },  // Kode Unit
        { wch: 25 },  // FC Name
        { wch: 30 },  // Total Setoran
        { wch: 22 },  // Persentase %
        { wch: 45 }   // Visual bars
      ];

      // Sheet 2 Data: data pembayaran nasabah
      const sheet2Data: any[][] = [
        ["PT BANK RAKYAT INDONESIA (PERSERO) Tbk"],
        ["DAFTAR DATA REALISASI PEMBAYARAN DEBITUR KELOLAAN FIELD COLLECTION"],
        [`Periode Laporan: ${exportLabel}`],
        [],
        ["No", "Tanggal Setor", "Nama Nasabah / Debitur", "Nomor Rekening", "Unit Kerja Kelolaan", "Kode Unit", "Petugas FC (Penagih)", "Jumlah Setoran Hasil (Rp)", "Tipe Pipeline", "Informasi & Keterangan Hasil Kunjungan"]
      ];

      if (paymentVisits.length === 0) {
        sheet2Data.push(["Tidak ada data pembayaran nasabah yang tersaring pada pilihan filter ini."]);
      } else {
        paymentVisits.forEach((v, index) => {
          sheet2Data.push([
            index + 1,
            v.visitDate,
            v.customerName,
            v.accountNumber || "-",
            v.unitName.replace(" PURWAKARTA", ""),
            v.code,
            v.fcName,
            formatRupiah(v.setorPokok || 0),
            v.pipelineType || "-",
            v.remarks || "-"
          ]);
        });
      }

      const ws2 = XLSX.utils.aoa_to_sheet(sheet2Data);
      ws2['!cols'] = [
        { wch: 6 },   // No
        { wch: 15 },  // Tanggal
        { wch: 28 },  // Nama
        { wch: 20 },  // Norek
        { wch: 24 },  // Unit
        { wch: 12 },  // Kode Unit
        { wch: 25 },  // FC
        { wch: 26 },  // Jumlah Setoran
        { wch: 15 },  // Pipeline
        { wch: 45 }   // Keterangan
      ];

      // Sheet 3 Data: data kunjungan FC
      const sheet3Data: any[][] = [
        ["PT BANK RAKYAT INDONESIA (PERSERO) Tbk"],
        ["LAPORAN INTEGRAL DATA KUNJUNGAN PETUGAS FIELD COLLECTION DIREKAP"],
        [`Periode Laporan: ${exportLabel}`],
        [],
        ["No", "Kategori Aktivitas", "Tanggal Visit", "Nama Unit Kerja", "Kode Unit", "Petugas FC", "Nama Nasabah / Debitur", "Nomor Rekening", "Outstanding (OS) Nasabah", "Nominal Setoran Hasil (Rp)", "Tipe Pipeline", "Alamat Rumah Debitur", "Keterangan Komitmen Hasil Kunjungan"]
      ];

      if (filtered.length === 0) {
        sheet3Data.push(["Tidak ada data kunjungan yang tercatat pada filter ini."]);
      } else {
        filtered.forEach((v, index) => {
          sheet3Data.push([
            index + 1,
            v.isRencana ? "RENCANA KUNJUNGAN" : "REALISASI KUNJUNGAN",
            v.visitDate,
            v.unitName.replace(" PURWAKARTA", ""),
            v.code,
            v.fcName,
            v.customerName,
            v.accountNumber || "-",
            formatRupiah(v.outstanding || 0),
            formatRupiah(v.setorPokok || 0),
            v.pipelineType || "-",
            v.address || "-",
            v.remarks || "-"
          ]);
        });
      }

      const ws3 = XLSX.utils.aoa_to_sheet(sheet3Data);
      ws3['!cols'] = [
        { wch: 6 },   // No
        { wch: 24 },  // Kategori
        { wch: 15 },  // Tanggal
        { wch: 24 },  // Unit Kerja
        { wch: 12 },  // Kode
        { wch: 25 },  // FC Name
        { wch: 28 },  // Nasabah
        { wch: 20 },  // Rekening
        { wch: 25 },  // OS
        { wch: 25 },  // Setor
        { wch: 15 },  // Pipeline
        { wch: 35 },  // Alamat
        { wch: 50 }   // Ket
      ];

      // Sheet 4 Data: ranking FC
      const sheet4Data: any[][] = [
        ["PT BANK RAKYAT INDONESIA (PERSERO) Tbk"],
        ["PERINGKAT KINERJA INDIVIDUAL PETUGAS FIELD COLLECTION (LEADERBOARD)"],
        [`Periode Laporan: ${exportLabel}`],
        [],
        ["Rank", "Nama Petugas FC", "Unit Kerja Kelolaan", "Kode Unit", "Total Agenda Kunjungan", "Kunjungan Selesai", "Total Realisasi Setoran Collection (Rp)", "Kategori Kinerja (Rank)", "Kontribusi Kinerja (%)", "Visual Kontribusi Leaderboard"]
      ];

      fcPerformanceList.forEach((fc, index) => {
        const pct = (fc.totalSetoran / maxFCPayment) * 100;
        const barBlockCount = Math.min(20, Math.max(0, Math.round(pct / 5)));
        const barCharString = "■".repeat(barBlockCount) + "░".repeat(20 - barBlockCount);
        sheet4Data.push([
          index + 1,
          fc.fcName,
          fc.unitName,
          fc.code,
          fc.visitCount,
          fc.executedCount,
          formatRupiah(fc.totalSetoran || 0),
          `Rank ${fc.rank}`,
          parseFloat(pct.toFixed(2)),
          `${barCharString} ${pct.toFixed(0)}%`
        ]);
      });

      const ws4 = XLSX.utils.aoa_to_sheet(sheet4Data);
      ws4['!cols'] = [
        { wch: 8 },   // Rank
        { wch: 25 },  // FC Name
        { wch: 24 },  // Unit
        { wch: 12 },  // Kode Unit
        { wch: 22 },  // Total Agenda
        { wch: 20 },  // Selesai
        { wch: 35 },  // Total setoran
        { wch: 22 },  // Rank label
        { wch: 22 },  // Kontribusi
        { wch: 30 }   // Visual bars
      ];

      // Add to workbook
      XLSX.utils.book_append_sheet(wb, ws3, "data kunjungan FC");
      XLSX.utils.book_append_sheet(wb, ws4, "ranking FC");
      XLSX.utils.book_append_sheet(wb, ws2, "data pembayaran nasabah");

      // Save workbook
      const safeLabel = exportRangeType === 'all' ? 'Semua' : exportRangeType === 'date' ? targetDate : targetMonth;
      XLSX.writeFile(wb, `Laporan_Monitoring_FC_${safeLabel}.xlsx`);

      setIsExportModalOpen(false);
    } else {
      // PDF print format
      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        alert("Pop-up diblokir. Silakan izinkan pop-up untuk mencetak PDF laporan.");
        return;
      }

      const rowsHTML = filtered.map((v, i) => `
        <tr>
          <td style="text-align: center;">${i + 1}</td>
          <td>${v.visitDate}</td>
          <td><b>${v.unitName.replace(" PURWAKARTA", "")}</b><br/><span style="color:#64748b; font-size:9px;">FC: ${v.fcName}</span></td>
          <td><b>${v.customerName}</b><br/><span style="color:#475569; font-size:9px;">Norek: ${v.accountNumber || "-"}</span></td>
          <td class="currency">${formatRupiah(v.outstanding)}</td>
          <td class="currency" style="color: ${v.setorPokok > 0 ? '#15803d' : '#1e293b'}; font-weight: ${v.setorPokok > 0 ? 'bold' : 'normal'};">
            ${v.setorPokok > 0 ? formatRupiah(v.setorPokok) : "-"}
          </td>
          <td><span style="background:#f1f5f9; padding:2px 5px; border-radius:4px; font-size:9px; font-weight:bold;">${v.pipelineType}</span></td>
          <td>
            <span style="font-weight: bold; font-size:9px; color: ${v.isRencana ? '#b45309' : '#15803d'};">
              [${v.isRencana ? "RENCANA" : "TERLAKSANA"}]
            </span><br/>
            ${v.remarks || "-"}
          </td>
        </tr>
      `).join("");

      const totalOS = filtered.reduce((acc, current) => acc + current.outstanding, 0);
      const totalSetor = filtered.reduce((acc, current) => acc + current.setorPokok, 0);

      printWindow.document.write(`
        <html>
          <head>
            <title>Laporan_Kunjungan_FC_${exportRangeType}</title>
            <style>
              body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #1e293b; padding: 30px; line-height: 1.4; background:#fff; }
              .header { text-align: center; border-bottom: 3px double #00529C; padding-bottom: 12px; margin-bottom: 20px; }
              .logo { font-size: 20px; font-weight: 800; color: #00529C; letter-spacing: 0.5px; margin-bottom: 4px; }
              .subtitle { font-size: 10px; font-weight: bold; text-transform: uppercase; letter-spacing: 1.5px; color: #64748b; }
              .title { font-size: 14px; font-weight: bold; margin-top: 12px; text-transform: uppercase; color: #0f172a; border: 1px solid #cbd5e1; display: inline-block; padding: 4px 16px; background: #f8fafc; border-radius: 8px; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 10.5px; }
              th { background-color: #f1f5f9; border: 1px solid #cbd5e1; padding: 10px 8px; font-weight: bold; text-align: left; text-transform: uppercase; font-size: 9.5px; color: #334155; }
              td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; vertical-align: top; }
              .currency { font-family: monospace; text-align: right; }
              .summary-box { margin-top: 25px; padding: 15px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; font-size: 11px; }
              .summary-grid { display: flex; justify-content: space-between; }
              .summary-col { flex: 1; }
              .summary-label { color:#64748b; font-size: 9px; text-transform: uppercase; font-weight:bold; }
              .summary-value { font-size:14px; font-weight:800; color:#0f172a; margin-top:3px; }
              .footer { margin-top: 50px; display: flex; justify-content: space-between; font-size: 11px; text-align:center; }
              .sig-title { margin-bottom: 60px; color:#475569; font-weight:600; }
              @media print {
                body { padding: 0; }
                button { display: none; }
              }
            </style>
          </head>
          <body>
            <div style="text-align:right; margin-bottom:15px;">
              <button onclick="window.print()" style="background:#00529C; color:#fff; border:none; padding:8px 16px; font-weight:bold; border-radius:6px; cursor:pointer; font-size:12px;">Cetak / Simpan PDF</button>
            </div>
            <div class="header">
              <div class="logo">PT BANK RAKYAT INDONESIA (PERSERO) Tbk</div>
              <div class="subtitle">KANTOR CABANG PURWAKARTA • DIVISI MONITORING FIELD COLLECTION</div>
              <div class="title">LAPORAN MONITORING KUNJUNGAN PETUGAS FC</div>
              <div style="font-size: 11px; margin-top: 6px; color: #64748b;">Rentang Cetak: <b>\${exportLabel}</b> • Tanggal Unduh: \${new Date().toLocaleDateString('id-ID')}</div>
            </div>

            <table>
              <thead>
                <tr>
                  <th style="width: 35px; text-align:center;">No</th>
                  <th style="width: 70px;">Tanggal</th>
                  <th>Unit Kerja</th>
                  <th>Debitur / Nasabah</th>
                  <th style="text-align:right;">Outstanding (OS)</th>
                  <th style="text-align:right;">Nominal Setor</th>
                  <th style="width: 70px;">Pipeline</th>
                  <th>Komitmen Hasil Kunjungan</th>
                </tr>
              </thead>
              <tbody>
                \${rowsHTML}
              </tbody>
            </table>

            <div class="summary-box">
              <div class="summary-grid">
                <div class="summary-col">
                  <div class="summary-label">TOTAL DATA DINILAI</div>
                  <div class="summary-value">\${filtered.length} Kunjungan</div>
                </div>
                <div class="summary-col">
                  <div class="summary-label">TOTAL OUTSTANDING (OS) TERPANTAU</div>
                  <div class="summary-value" style="font-family:monospace;">\${formatRupiah(totalOS)}</div>
                </div>
                <div class="summary-col">
                  <div class="summary-label">TOTAL TRANSAKSI SETORAN (MTD)</div>
                  <div class="summary-value" style="color:#15803d; font-family:monospace;">\${formatRupiah(totalSetor)}</div>
                </div>
              </div>
            </div>

            <div class="footer">
              <div style="width:200px;">
                <div class="sig-title">Mengetahui,<br/>Pemimpin Cabang BRI Purwakarta</div>
                <div style="font-weight:bold; border-bottom:1px solid #1e293b; padding-bottom:4px; margin-bottom:4px;">PRABOWO HARIANTO</div>
                <div style="font-size:9px; color:#64748b;">NIP: 9815-2883-91823</div>
              </div>
              <div style="width:200px;">
                <div class="sig-title">Dibuat Oleh,<br/>Supervisor Field Collection</div>
                <div style="font-weight:bold; border-bottom:1px solid #1e293b; padding-bottom:4px; margin-bottom:4px;">MEIDY CITRA DEWI</div>
                <div style="font-size:9px; color:#64748b;">NIP: 2024-4357-12401</div>
              </div>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      setIsExportModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Back to Dashboard and Title header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <button 
          onClick={() => setCurrentView('workspace-menu')}
          className="inline-flex items-center space-x-2 text-xs font-black uppercase text-[#00529C] hover:text-blue-800 transition-all bg-white px-5 py-3 rounded-xl border border-slate-205 cursor-pointer shadow-sm tracking-wider font-sans"
          id="btn-back-to-dashboard"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Menu Kerja</span>
        </button>

        {/* Operational badge */}
        <div className="bg-blue-50 border border-blue-100 rounded-2xl px-5 py-3 flex items-center space-x-3 w-full sm:w-auto" id="br-branch-badge">
          <Activity className="w-5 h-5 text-[#00529C] animate-pulse" />
          <div>
            <h4 className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Cabang BRI Purwakarta</h4>
            <p className="text-xs font-bold text-[#00529C]">22 Unit Terdaftar Terintegrasi</p>
          </div>
        </div>
      </div>

      {/* Success alert message block */}
      {showSuccessToast && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-emerald-55 text-emerald-80 bg-[#ecfdf5] border border-emerald-200 rounded-2xl p-4 flex items-center space-x-3 shadow-sm font-sans"
          id="live-toast-alert"
        >
          <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 animate-bounce" />
          <div className="text-xs font-bold">
            Arsip kunjungan FC berhasil ditambahkan secara real-time! Performa harian hari ini & total MTD diperbarui otomatis.
          </div>
        </motion.div>
      )}
            {/* Content Form and Table Monitor */}
      <div className="w-full space-y-4">
        
        {/* VISITS RECORD VIEWER TABLE MONITOR (FULL PAGE WIDTH) */}
        <div className="w-full space-y-4">
          
          {/* Filtering operations panel details bar */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4 font-sans" id="filter-panel-box">
            
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100 font-sans">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm tracking-wide uppercase">
                  Sistem Integrasi Kunjungan Lapangan
                </h3>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={handleClearAllVisitsClick}
                  className="inline-flex items-center space-x-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] px-4 py-2.5 rounded-xl shadow cursor-pointer uppercase tracking-wider transition-all w-full sm:w-auto justify-center"
                  id="btn-clear-field-visits"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Kosongkan Kunjungan</span>
                </button>

                <button
                  onClick={() => setIsExportModalOpen(true)}
                  className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] px-4 py-2.5 rounded-xl shadow cursor-pointer uppercase tracking-wider transition-all w-full sm:w-auto justify-center"
                  id="btn-export-field-visits"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Ekspor Data Kunjungan</span>
                </button>
              </div>
            </div>

            {/* Filtering options selectors with Rencana Baru Compact Card Trigger */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
              
              {/* Opsi dropdown filter unit */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider font-sans">
                  Saring Wilayah Unit Kerja <span className="text-[#00529C]">●</span>
                </label>
                <select
                  value={filterUnitId}
                  onChange={(e) => setFilterUnitId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-205 rounded-xl text-slate-800 font-extrabold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none text-xs cursor-pointer opacity-90 transition-all hover:opacity-100"
                  id="filter-unit-dropdown"
                >
                  <option value="all">Semua</option>
                  {units.filter((unit) => !unit.isDeleted).map((unit) => {
                     const { cleanName } = getUnitDisplayInfo(unit);
                     return (
                       <option key={unit.id} value={unit.id}>
                         👤 {unit.fcName} - (Unit: {cleanName.replace(" PURWAKARTA", "")})
                       </option>
                     );
                  })}
                </select>
              </div>

              {/* Opsi dropdown filter Tanggal */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider font-sans">
                  Saring Tanggal Kunjungan <span className="text-orange-500">●</span>
                </label>
                <select
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-205 rounded-xl text-slate-800 font-extrabold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none text-xs cursor-pointer opacity-90 transition-all hover:opacity-100"
                  id="filter-date-dropdown"
                >
                  <option value="all">Semua</option>
                  {uniqueDates.map((dateStr) => (
                     <option key={dateStr} value={dateStr}>
                       🗓️ {getIndoTodayLabel(dateStr)}
                     </option>
                  ))}
                </select>
              </div>

              {/* Text Search keyboard bar */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider font-sans">
                  Pencarian Kata Kunci
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari nasabah, norek, dll..."
                    value={localSearch}
                    onChange={(e) => setLocalSearch(e.target.value)}
                    className="w-full pl-9 pr-8 py-2.5 border border-slate-200 bg-white rounded-xl text-xs focus:ring-2 focus:ring-[#00529C] outline-none text-slate-800 font-semibold"
                    id="search-visits-input"
                  />
                  {localSearch && (
                    <button
                      onClick={() => setLocalSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 font-extrabold text-sm"
                      id="btn-clear-visits-search"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              {/* RE-DESIGNED Compact Card for Add New Rencana "+" in the grid - Full Orange Accent */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider font-sans">
                  Rencana Baru <span className="text-[#F7941D]">●</span>
                </label>
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="w-full flex items-center justify-center space-x-1.5 bg-[#F7941D] hover:bg-opacity-90 text-white font-extrabold py-2.5 rounded-xl border border-transparent shadow-sm active:scale-95 transition-all cursor-pointer text-xs uppercase tracking-wider"
                  id="btn-add-plans-mod-box"
                >
                  <Plus className="w-4 h-4 text-white font-bold" />
                  <span>Buat Rencana</span>
                </button>
              </div>
            </div>

            {/* Dynamic Ribbon context display */}
            {filterUnitId !== "all" && (() => {
              const activeUnitObj = units.find(u => u.id === filterUnitId);
              if (!activeUnitObj) return null;
              const { code, cleanName } = getUnitDisplayInfo(activeUnitObj);
              return (
                <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-4 text-[11px] text-slate-700 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 font-sans shadow-xs mt-3" id="filtered-context-info">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse"></span>
                      <span className="text-slate-800 font-extrabold">
                        Wilayah Aktif: {cleanName} (Kode Unit: {code})
                      </span>
                    </div>
                    <p className="text-slate-500 text-[10px]">
                      Petugas FC: <strong className="text-[#00529C]">{activeUnitObj.fcName}</strong>. Saat ini Anda sedang menyaring rencana kunjungan untuk unit ini saja.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-stretch sm:self-auto">
                    <button 
                      type="button"
                      onClick={() => setFilterUnitId("all")}
                      className="w-full sm:w-auto inline-flex items-center justify-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold px-3 py-2 rounded-xl text-[10px] uppercase tracking-wider transition-all shadow-xs cursor-pointer"
                    >
                      🌐 Tampilkan Semua Rencana FC (22 Unit)
                    </button>
                  </div>
                </div>
              );
            })()}

          </div>

          {/* DYNAMIC MASTER TABLE IN PROFESSIONAL DESIGN */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden font-sans" id="visits-table-parent">
            
            {/* Total Summary Row (Placed at the very top for direct visibility) */}
            <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row justify-between items-center text-[10px] text-slate-550 font-extrabold uppercase tracking-widest font-sans gap-2">
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2 w-2 rounded-full bg-[#00529C] inline-block"></span>
                <strong className="font-black text-slate-900">{searchedFilteredVisits.length} kunjungan</strong> dari <strong className="font-black text-slate-650">{allVisits.length} data</strong>
              </span>
              {searchedFilteredVisits.length > 0 && (
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <span className="font-mono text-xs font-black bg-[#00529C]/10 px-3 py-1.5 rounded-xl border border-[#00529C]/25 text-[#00529C] inline-flex items-center gap-1.5 shadow-xs uppercase tracking-wider normal-case">
                    <span className="font-bold text-[10px] text-[#00529C]/80 uppercase tracking-widest mr-0.5">Total Setoran:</span>
                    {formatRupiah(searchedFilteredVisits.reduce((sum, v) => sum + v.setorPokok, 0))}
                  </span>
                  {(() => {
                    const totalPlans = searchedFilteredVisits.length;
                    const totalRealized = searchedFilteredVisits.filter(v => !v.isRencana).length;
                    const pct = totalPlans > 0 ? Math.round((totalRealized / totalPlans) * 100) : 0;
                    return (
                      <span className="font-mono text-xs font-black bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-250 text-emerald-700 inline-flex items-center gap-1.5 shadow-xs uppercase tracking-wider normal-case">
                        <span className="font-bold text-[10px] text-emerald-600 uppercase tracking-widest mr-0.5">Persentase Kunjungan:</span>
                        {pct}% <span className="text-[9px] text-emerald-600 font-normal">({totalRealized}/{totalPlans} Kunjungan)</span>
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-205 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                    <th className="px-4 py-4 text-center w-28">Tanggal Visit</th>
                    <th className="px-4 py-4 w-48">Unit Kerja & Petugas FC</th>
                    <th className="px-4 py-4 w-52">Nama Nasabah & No. Rekening</th>
                    <th className="px-4 py-4 w-44">OS & Setor Pokok</th>
                    <th className="px-4 py-4 w-44">Alamat</th>
                    <th className="px-4 py-4 min-w-[180px]">Hasil / Keterangan</th>
                    <th className="px-4 py-4 text-center w-28">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                  {searchedFilteredVisits.length > 0 ? (
                    searchedFilteredVisits.map((visit) => {
                      const isTodayVisit = visit.visitDate === getTodayDateStr();
                      const isRencana = !!visit.isRencana;
                      return (
                        <tr 
                          key={visit.id} 
                          className={`hover:bg-slate-55/65 transition-colors ${
                            isRencana ? "bg-amber-50/20" : ""
                          }`}
                        >
                          
                          {/* COLUMN 1: TANGGAL VISIT */}
                          <td className="px-4 py-4 text-center">
                            <div className="flex flex-col items-center justify-center">
                              <span className={`inline-flex items-center justify-center font-bold px-2.5 py-1 rounded-xl text-[10px] font-mono border ${
                                isTodayVisit 
                                  ? 'bg-blue-50 text-[#00529C] border-blue-105 font-extrabold' 
                                  : 'bg-slate-50 text-slate-600 border-slate-200'
                              }`}>
                                {(() => {
                                  const parts = visit.visitDate.split("-");
                                  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
                                  return visit.visitDate;
                                })()}
                              </span>
                            </div>
                          </td>

                          {/* COLUMN 2: UNIT KERJA & OFFICERS */}
                          <td className="px-4 py-4">
                            <div className="space-y-0.5">
                              <span className="font-extrabold text-slate-900 block tracking-wide uppercase text-[11px]">
                                {visit.unitName.replace(" PURWAKARTA", "")}
                              </span>
                              <div className="flex items-center space-x-1 text-slate-500 font-sans text-[10.5px]">
                                <span className="bg-slate-100 text-[#00529C] font-mono text-[9px] px-1 py-0.2 rounded font-bold border border-slate-200/50">
                                  {visit.code}
                                </span>
                                <span className="font-semibold text-slate-700 block text-[9.5px] truncate">
                                  {visit.fcName}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* COLUMN 3: DEBTOR DATA DETAILS */}
                          <td className="px-4 py-4">
                            <div className="space-y-1">
                              <span className="font-extrabold text-slate-900 block text-[11.5px]">
                                {visit.customerName}
                              </span>
                              <span className="text-[9.5px] text-slate-500 font-mono font-bold block bg-slate-50 px-1.5 py-0.5 rounded border border-slate-150 inline-block font-sans">
                                Rek: {visit.accountNumber}
                              </span>
                              <div className="flex items-center gap-1.5 mt-1">
                                {isRencana ? (
                                  <span className="inline-block bg-amber-100 text-amber-800 font-extrabold text-[8.5px] px-2 py-0.5 rounded-full uppercase tracking-wider border border-amber-300 font-sans">
                                    📝 Rencana
                                  </span>
                                ) : (
                                  <span className="inline-block bg-emerald-100 text-emerald-800 font-extrabold text-[8.5px] px-2 py-0.5 rounded-full uppercase tracking-wider border border-emerald-300 font-sans">
                                    ✅ Terlaksana
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* COLUMN 4: RUPIAH OUTSTANDING & PAYMENT SETORAN */}
                          <td className="px-4 py-4">
                            <div className="space-y-1 text-[11px]">
                              <div className="text-slate-500">
                                OS: <span className="font-mono font-bold text-slate-900 block">{formatRupiah(visit.outstanding)}</span>
                              </div>
                              
                              <div className="pt-0.5 space-y-1">
                                {isRencana ? (
                                  <span className="inline-flex items-center space-x-1 bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase font-sans">
                                    <span>Rencana • Rp 0</span>
                                  </span>
                                ) : (
                                  <>
                                    {visit.setorPokok > 0 ? (
                                      <div className="flex flex-col gap-0.5">
                                        <div className="inline-flex items-center space-x-1 bg-emerald-50 text-emerald-800 border border-emerald-100 px-2 py-0.5 rounded-lg font-bold w-fit text-[10.5px]">
                                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                                          <span className="font-mono">Pokok: {formatRupiah(visit.setorPokok)}</span>
                                        </div>
                                        {visit.bunga !== undefined && visit.bunga > 0 && (
                                          <div className="inline-flex items-center space-x-1 bg-blue-50 text-blue-800 border border-blue-105 px-2 py-0.5 rounded-lg text-[10px] font-bold w-fit">
                                            <span className="h-1.5 w-1.5 rounded-full bg-blue-400"></span>
                                            <span className="font-mono">Bunga: {formatRupiah(visit.bunga)}</span>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex flex-col gap-1">
                                        <span className="inline-flex items-center space-x-1 bg-slate-100 text-slate-650 border border-slate-200 px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase font-sans w-fit">
                                          <span>Tidak Menyeter</span>
                                        </span>
                                        {visit.bunga !== undefined && visit.bunga > 0 && (
                                          <div className="inline-flex items-center space-x-1 bg-blue-50 text-blue-800 border border-blue-105 px-2 py-0.5 rounded-lg text-[10px] font-bold w-fit">
                                            <span className="h-1.5 w-1.5 rounded-full bg-blue-400"></span>
                                            <span className="font-mono">Bunga: {formatRupiah(visit.bunga)}</span>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* COLUMN 5: ALAMAT */}
                          <td className="px-4 py-4 max-w-xs">
                            <div className="flex items-start space-x-1 text-slate-550 leading-relaxed text-[11px]">
                              <MapPin className="w-3.5 h-3.5 mt-0.5 text-[#F7941D] flex-shrink-0" />
                              <span className="break-words font-medium">
                                {visit.address}
                              </span>
                            </div>
                          </td>

                          {/* COLUMN 6: KETERANGAN */}
                          <td className="px-4 py-4 max-w-sm text-[11px] leading-relaxed">
                            {isRencana ? (
                              <span className="text-amber-700 italic font-medium bg-amber-50/50 border border-amber-200/50 px-2 py-1 rounded-xl block">
                                ⏳ Belum dikunjungi. Menunggu penyetoran nominal dan pembukuan keterangan kunjungan...
                              </span>
                            ) : (
                              <span className="text-slate-650 italic">
                                "{visit.remarks}"
                              </span>
                            )}
                          </td>

                          {/* COLUMN 7: ACTION EDIT/DELETE BUTTONS */}
                          <td className="px-4 py-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => {
                                  setEditingVisit(visit);
                                  setEditSetorPokok(visit.setorPokok > 0 ? visit.setorPokok.toString() : "");
                                  setEditBunga(visit.bunga && visit.bunga > 0 ? visit.bunga.toString() : "");
                                  setEditRemarks(visit.remarks);
                                  setEditError("");
                                }}
                                className={`px-3 py-1.5 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-all scale-95 hover:scale-100 cursor-pointer shadow-xs inline-flex items-center ${
                                  isRencana 
                                    ? 'bg-[#F7941D] text-white hover:bg-[#e08418] border border-orange-555' 
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-201'
                                }`}
                              >
                                {isRencana ? "Hasil Kunjungan" : "Edit Hasil"}
                              </button>
                              <button
                                onClick={() => handleDeleteVisitClick(visit)}
                                className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl border border-rose-200/50 transition-all cursor-pointer inline-flex items-center"
                                title="Hapus Kunjungan"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>

                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-6 py-16 text-center text-slate-400">
                        <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3 animate-bounce" />
                        <span className="font-bold text-sm block text-slate-600">Tidak ada riwayat kunjungan</span>
                        <span className="text-xs text-slate-400 mt-1 block">Silakan ubah filter area atau cari dengan kata kunci lain</span>
                        {allVisits.length === 0 && (
                          <button
                            onClick={() => {
                              localStorage.removeItem("visits_cleared");
                              localStorage.removeItem("visits_deleted_ids");
                              window.location.reload();
                            }}
                            className="mt-4 px-4 py-2.5 bg-[#00529C] hover:bg-blue-800 text-white font-bold text-[11px] uppercase tracking-wider rounded-xl shadow cursor-pointer transition-all inline-flex items-center gap-1.5"
                          >
                            <span>Muat Ulang Data Simulasi</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Styled subtle footer line */}
            <div className="bg-slate-50 border-t border-slate-100 px-6 py-3 text-center text-[9px] text-slate-400 font-medium uppercase tracking-wider font-sans">
              PT Bank Rakyat Indonesia (Persero) Tbk. • Kantor Cabang Purwakarta
            </div>

          </div>

        </div>

      </div>

      {/* FLOAT MODAL DIALOG POPUP FOR EDITING / UPDATING VISIT EXECUTION STATUS */}
      {editingVisit && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 font-sans block">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[32px] border border-slate-200 shadow-2xl overflow-hidden w-full max-w-lg text-slate-900"
          >
            {/* Modal header */}
            <div className="bg-[#00529C] text-white px-6 py-5 flex items-center justify-between border-b-2 border-[#F7941D]">
              <div className="flex items-center space-x-2">
                <Plus className="w-5 h-5 text-amber-400 rotate-45" />
                <h3 className="font-extrabold uppercase text-xs tracking-wider">
                  Update Laporan Hasil Kunjungan
                </h3>
              </div>
              <button 
                onClick={() => setEditingVisit(null)}
                className="text-white opacity-80 hover:opacity-100 font-black text-xl leading-none"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 text-xs">
              
              {/* Context Summary */}
              <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-4 space-y-1">
                <div className="text-[10px] text-slate-450 uppercase font-extrabold tracking-wider">Nasabah tujuan</div>
                <div className="font-extrabold text-slate-900 text-sm">{editingVisit.customerName}</div>
                <div className="text-slate-500 font-mono text-[10px] font-bold">No. Rekening: {editingVisit.accountNumber}</div>
                <div className="text-slate-500 mt-1 font-sans text-[10px]">
                  Outstanding Unit: <strong className="font-mono text-slate-900">{formatRupiah(editingVisit.outstanding)}</strong>
                </div>
              </div>

              {editError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-600 font-bold rounded-xl">
                  ⚠️ {editError}
                </div>
              )}

              {/* Input: Setor Pokok + Alih Tagih */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-650 mb-1.5 tracking-wider font-sans">
                  Nominal Setor Pokok + Alih Tagih (Rp) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">Rp</span>
                  <input 
                    type="number"
                    placeholder="Bila tidak menyetor, isi dengan 0..."
                    value={editSetorPokok}
                    onChange={(e) => setEditSetorPokok(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 border border-slate-205 rounded-xl font-mono text-slate-800 font-bold outline-none focus:ring-2 focus:ring-[#00529C]"
                    required
                  />
                </div>
                {editSetorPokok && !isNaN(parseFloat(editSetorPokok)) && (
                  <p className="mt-1 text-[9px] text-[#10b981] font-bold">
                    Konfirmasi Pokok + AT: {formatRupiah(parseFloat(editSetorPokok))}
                  </p>
                )}
              </div>

              {/* Input: Bunga (Opsional) */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-650 mb-1.5 tracking-wider font-sans">
                  Nominal Bunga (Rp) <span className="text-slate-400">• Opsional</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">Rp</span>
                  <input 
                    type="number"
                    placeholder="Masukkan nominal bunga jika ada..."
                    value={editBunga}
                    onChange={(e) => setEditBunga(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 border border-slate-205 rounded-xl font-mono text-slate-800 font-bold outline-none focus:ring-2 focus:ring-[#00529C]"
                  />
                </div>
                {editBunga && !isNaN(parseFloat(editBunga)) && (
                  <p className="mt-1 text-[9px] text-blue-600 font-bold">
                    Konfirmasi Bunga: {formatRupiah(parseFloat(editBunga))}
                  </p>
                )}
              </div>

              {/* Input: Remarks / Keterangan Kunjungan */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-550 mb-1.5 tracking-wider">
                  Hasil Kunjungan / Keterangan Penagihan <span className="text-red-500">*</span>
                </label>
                <textarea 
                  placeholder="Ceritakan detail komitmen janji bayar, kendala usahanya, atau bukti transfer pembayaran yang dilakukan..."
                  value={editRemarks}
                  onChange={(e) => setEditRemarks(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2.5 border border-slate-205 rounded-xl text-slate-800 font-medium outline-none focus:ring-2 focus:ring-[#00529C]"
                  required
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingVisit(null)}
                  className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold uppercase rounded-xl tracking-wider text-[10px] transition-all cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-3 bg-[#E08418] hover:bg-[#F7941D] text-white font-extrabold uppercase rounded-xl tracking-wider text-[10px] transition-all shadow-md cursor-pointer inline-flex items-center"
                >
                  Simpan Laporan Realisasi
                </button>
              </div>

            </form>
          </motion.div>
        </div>
      )}

      {/* ADD NEW VISIT PLAN MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 space-y-4 font-sans text-slate-900"
            id="add-fc-modal-container"
          >
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-amber-900 text-sm uppercase tracking-wider flex items-center gap-1.5 font-sans">
                  <Plus className="w-4.5 h-4.5 text-amber-605" />
                  Rencana Kunjungan Baru
                </h3>
                <p className="text-[10px] text-slate-500 font-bold mt-0.5">Mendaftarkan rencana kunjungan petugas FC ke nasabah</p>
              </div>
              <button 
                onClick={() => {
                  setIsAddModalOpen(false);
                  setFormError("");
                }}
                className="h-8 w-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-450 hover:text-slate-650 font-bold outline-none cursor-pointer"
              >
                ×
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-bold font-sans">
                ⚠️ {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              
              {/* Unit SELECTOR */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                  Unit Kerja Dan FC <span className="text-red-500">*</span>
                </label>
                <select 
                  value={formUnitId}
                  onChange={(e) => setFormUnitId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-205 rounded-xl text-slate-800 font-extrabold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none text-xs cursor-pointer"
                  id="form-unit-select"
                >
                  {units.filter((unit) => !unit.isDeleted).map((unit) => {
                    const { code, cleanName } = getUnitDisplayInfo(unit);
                    return (
                      <option key={unit.id} value={unit.id}>
                        👤 {unit.fcName} - {cleanName.replace(" PURWAKARTA", "")} ({code})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* DATE */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                  Tanggal Visit / Kunjungan <span className="text-red-500">*</span>
                </label>
                <input 
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-205 rounded-xl text-slate-800 font-bold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none text-xs"
                  id="form-date-input"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* NAME */}
                <div>
                  <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                    Nama Nasabah / Debitur <span className="text-red-500">*</span>
                  </label>
                  <input 
                    type="text"
                    placeholder="Contoh: Susanti Wijaya"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-205 rounded-xl text-slate-800 font-bold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none text-xs"
                    id="form-customer-name"
                    required
                  />
                </div>

                {/* ACCOUNT */}
                <div>
                  <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                    Nomor Rekening Nasabah
                  </label>
                  <input 
                    type="text"
                    placeholder="Contoh: 3290-01-098522-53-1"
                    value={formAccount}
                    onChange={(e) => setFormAccount(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-205 rounded-xl text-slate-700 font-mono focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none text-xs font-bold"
                    id="form-account-no"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* OUTSTANDING */}
                <div>
                  <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                    Outstanding (OS) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-450 z-10">
                      Rp
                    </span>
                    <input 
                      type="number"
                      placeholder="Nominal OS..."
                      value={formOutstanding}
                      onChange={(e) => setFormOutstanding(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-205 rounded-xl text-slate-755 font-mono focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none font-bold text-xs"
                      id="form-outstanding-val"
                      required
                    />
                  </div>
                  {formOutstanding && !isNaN(parseFloat(formOutstanding)) && (
                    <p className="mt-1 text-[9px] text-[#00529C] font-bold">
                      Format OS: {formatRupiah(parseFloat(formOutstanding))}
                    </p>
                  )}
                </div>

                {/* PIPELINE -> FC fills this in entirely by themselves as requested! */}
                <div>
                  <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                    Jenis/Tipe Pipeline <span className="text-slate-400 font-normal">(opsional)</span>
                  </label>
                  <input 
                    type="text"
                    placeholder="Contoh: Kupedes, KUR Mikro..."
                    value={formPipeline}
                    onChange={(e) => setFormPipeline(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-205 rounded-xl text-slate-800 font-bold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none text-xs"
                    id="form-pipeline-input"
                  />
                </div>
              </div>

              {/* ADDRESS */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-550 mb-1.5 tracking-wider">
                  Alamat Debitur/Rumah <span className="text-red-500">*</span>
                </label>
                <textarea 
                  placeholder="Detail alamat domisili debitur..."
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-205 rounded-xl text-slate-700 font-medium focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none text-xs"
                  id="form-address-textarea"
                  required
                />
              </div>

              {/* ACTIONS */}
              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setFormError("");
                  }}
                  className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold uppercase rounded-xl tracking-wider text-[10px] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-3 bg-[#00529C] hover:bg-blue-700 text-white font-extrabold uppercase rounded-xl tracking-wider text-[10px] shadow-md cursor-pointer inline-flex items-center space-x-2"
                >
                  <Plus className="w-4 h-4 text-white" />
                  <span>Simpan Rencana Kunjungan</span>
                </button>
              </div>

            </form>
          </motion.div>
        </div>
      )}

      {/* EXPORT DATA VISITS MODAL */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4 font-sans text-slate-900"
            id="export-modal-container"
          >
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-emerald-990 text-sm uppercase tracking-wider flex items-center gap-1.5 font-sans">
                  <Printer className="w-4.5 h-4.5 text-emerald-600" />
                  Ekspor Laporan Kunjungan
                </h3>
                <p className="text-[10px] text-slate-500 font-bold mt-0.5">Pilih format cetak & rentang waktu pelaporan FC</p>
              </div>
              <button 
                onClick={() => setIsExportModalOpen(false)}
                className="h-8 w-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-605 font-bold outline-none cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              
              {/* Parameter 1: Select Date Range Type */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                  Saring Berdasarkan Waktu
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setExportRangeType("all")}
                    className={`py-2 px-3 border rounded-xl font-bold text-[10.5px] uppercase tracking-wider text-center transition-all cursor-pointer ${
                      exportRangeType === "all"
                        ? "bg-[#00529C] text-white border-blue-600 shadow-sm"
                        : "bg-slate-50 text-slate-600 border-slate-205 hover:bg-slate-100"
                    }`}
                  >
                    Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportRangeType("date")}
                    className={`py-2 px-3 border rounded-xl font-bold text-[10.5px] uppercase tracking-wider text-center transition-all cursor-pointer ${
                      exportRangeType === "date"
                        ? "bg-[#00529C] text-white border-blue-600 shadow-sm"
                        : "bg-slate-50 text-slate-600 border-slate-205 hover:bg-slate-100"
                    }`}
                  >
                    Tanggal
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportRangeType("month")}
                    className={`py-2 px-3 border rounded-xl font-bold text-[10.5px] uppercase tracking-wider text-center transition-all cursor-pointer ${
                      exportRangeType === "month"
                        ? "bg-[#00529C] text-white border-blue-600 shadow-sm"
                        : "bg-slate-50 text-slate-600 border-slate-205 hover:bg-slate-100"
                    }`}
                  >
                    Bulan
                  </button>
                </div>
              </div>

              {/* Dynamic Option Input fields */}
              {exportRangeType === "date" && (
                <div className="p-3 bg-slate-50 border border-slate-150 rounded-2xl">
                  <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                    Pilih Tanggal Laporan <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedExportDate}
                    onChange={(e) => setSelectedExportDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:ring-1 focus:ring-[#00529C] outline-none"
                  >
                    {uniqueDates.map(dateStr => (
                      <option key={dateStr} value={dateStr}>
                        {getIndoTodayLabelFull(dateStr)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {exportRangeType === "month" && (
                <div className="p-3 bg-slate-50 border border-slate-150 rounded-2xl">
                  <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                    Pilih Bulan Laporan <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedExportMonth}
                    onChange={(e) => setSelectedExportMonth(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:ring-1 focus:ring-[#00529C] outline-none"
                  >
                    {uniqueMonths.map(mStr => {
                      const [yy, mm] = mStr.split("-");
                      const monthNames = [
                        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
                        "Juli", "Agustus", "September", "Oktober", "November", "Desember"
                      ];
                      const label = `${monthNames[parseInt(mm) - 1] || mm} ${yy}`;
                      return (
                        <option key={mStr} value={mStr}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Parameter 2: Select Format Excel vs PDF */}
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                  Pilih Format Unduhan File
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setExportFormat("excel")}
                    className={`py-3 px-4 border rounded-2xl font-extrabold text-xs uppercase tracking-wider text-center flex flex-col items-center justify-center space-y-1 transition-all cursor-pointer ${
                      exportFormat === "excel"
                        ? "bg-emerald-50 text-emerald-800 border-emerald-350 ring-2 ring-emerald-100"
                        : "bg-slate-50 text-slate-650 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span className="text-lg">📊</span>
                    <span>Excel (.XLS)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat("pdf")}
                    className={`py-3 px-4 border rounded-2xl font-extrabold text-xs uppercase tracking-wider text-center flex flex-col items-center justify-center space-y-1 transition-all cursor-pointer ${
                      exportFormat === "pdf"
                        ? "bg-rose-50 text-rose-800 border-rose-350 ring-2 ring-rose-100"
                        : "bg-slate-50 text-slate-650 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span className="text-lg">📄</span>
                    <span>PDF / Cetak</span>
                  </button>
                </div>
              </div>

              {/* Signatures notice layout card */}
              <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl text-[10px] text-slate-500">
                💡 Dokumen PDF yang dihasilkan memiliki format tata letak laporan komprehensif, ditandatangani digital oleh Pimbinan Cabang & Supervisor FC Purwakarta.
              </div>

              {/* ACTIONS */}
              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsExportModalOpen(false)}
                  className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold uppercase rounded-xl tracking-wider text-[10px] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handlePerformExport}
                  className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold uppercase rounded-xl tracking-wider text-[10px] shadow-md cursor-pointer inline-flex items-center space-x-1.5"
                >
                  <CheckCircle className="w-4 h-4 text-white" />
                  <span>Mulai Unduh / Cetak</span>
                </button>
              </div>

            </div>
          </motion.div>
        </div>
      )}

      {/* CUSTOM CONFIRM DELETE SINGLE VISIT MODAL (IFRAME SAFE) */}
      {deletingVisitState && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4 font-sans text-slate-900"
            id="delete-confirm-modal-container"
          >
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-rose-955 text-sm uppercase tracking-wider flex items-center gap-1.5 font-sans">
                <AlertTriangle className="w-4.5 h-4.5 text-rose-600" />
                Konfirmasi Hapus Kunjungan
              </h3>
              <button 
                onClick={() => setDeletingVisitState(null)}
                className="h-8 w-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-605 font-bold outline-none cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Apakah Anda benar-benar yakin ingin menghapus seluruh data kunjungan/rencana kunjungan nasabah berikut?
              </p>
              <div className="p-3.5 bg-rose-50/50 border border-rose-100 rounded-2xl space-y-1 text-xs">
                <div>Nama Nasabah: <strong className="font-extrabold text-slate-900">{deletingVisitState.customerName}</strong></div>
                <div>No. Rekening: <strong className="font-mono text-slate-900">{deletingVisitState.accountNumber}</strong></div>
                <div>Tanggal Kunjungan: <strong className="font-mono text-slate-900">{deletingVisitState.visitDate}</strong></div>
                {deletingVisitState.setorPokok > 0 && (
                  <div>Nominal Setoran: <strong className="font-mono text-emerald-700">{formatRupiah(deletingVisitState.setorPokok)}</strong></div>
                )}
                <div>Status: <span className={`font-bold select-none ${deletingVisitState.isRencana ? 'text-amber-700 bg-amber-50' : 'text-emerald-700 bg-emerald-50'} px-2 py-0.5 rounded-lg text-[10px]`}>{deletingVisitState.isRencana ? '📝 Rencana' : '✅ Terlaksana'}</span></div>
              </div>
              <p className="text-[10px] text-rose-600 font-bold leading-relaxed bg-rose-50/20 p-2 rounded-xl border border-rose-100/30">
                ⚠️ PERHATIAN: Tindakan ini bersifat permanen dan data yang dihapus akan segera hilang dari database server Cloud Firestore.
              </p>
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeletingVisitState(null)}
                className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold uppercase rounded-xl tracking-wider text-[10.5px] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmDeleteVisit}
                className="px-5 py-3 bg-rose-600 hover:bg-rose-700 text-white font-extrabold uppercase rounded-xl tracking-wider text-[10.5px] shadow-md hover:shadow-rose-100 cursor-pointer transition-all"
              >
                Ya, Hapus Data
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* CUSTOM CONFIRM CLEAR ALL VISITS MODAL (IFRAME SAFE) */}
      {isConfirmClearAllOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4 font-sans text-slate-900"
            id="clear-all-confirm-modal-container"
          >
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-rose-955 text-sm uppercase tracking-wider flex items-center gap-1.5 font-sans">
                <AlertTriangle className="w-4.5 h-4.5 text-rose-600" />
                Kosongkan Database Kunjungan
              </h3>
              <button 
                onClick={() => setIsConfirmClearAllOpen(false)}
                className="h-8 w-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-605 font-bold outline-none cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Apakah Anda yakin ingin menghapus dan mengosongkan <strong className="text-rose-600 uppercase">Seluruh</strong> data riwayat kunjungan dari Firestore?
              </p>
              <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                Tindakan ini tidak dapat dibatalkan dan akan menyapu bersih semua riwayat serta data rencana kunjungan harian yang telah diisi oleh tim FC dari ke-22 Kantor Unit BRI Cabang Purwakarta.
              </p>
              <div className="p-3 bg-rose-50 border border-rose-150 rounded-2xl text-[10.5px] text-rose-700 font-bold leading-normal">
                ⚠️ TINDAKAN TINGKAT DARURAT: Semua visualisasi diagram, statistik rincian unit, dsb. akan diatur ulang menjadi nol (0) seketika setelah penyelesaian proses ini.
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsConfirmClearAllOpen(false)}
                className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold uppercase rounded-xl tracking-wider text-[10.5px] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmClearAllVisits}
                className="px-5 py-3 bg-rose-600 hover:bg-rose-700 text-white font-extrabold uppercase rounded-xl tracking-wider text-[10.5px] shadow-md hover:shadow-rose-100 cursor-pointer transition-all"
              >
                Ya, Bersihkan Database
              </button>
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
};
