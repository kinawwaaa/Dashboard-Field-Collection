import React, { useState, useMemo, useEffect } from "react";
import { UnifiedVisitsWorkspace } from "./components/UnifiedVisitsWorkspace";
import WorkspaceMenu from "./components/WorkspaceMenu";
import PipelineWorkspace from "./components/PipelineWorkspace";
import RankingFCWorkspace from "./components/RankingFCWorkspace";
import { RKATargetWorkspace } from "./components/RKATargetWorkspace";
import { 
  Building2, 
  AlertTriangle, 
  User, 
  Users,
  Phone, 
  ArrowLeft,
  DollarSign,
  TrendingDown,
  Search,
  ChevronRight,
  Printer,
  Calendar,
  X,
  Clock,
  Layers,
  ArrowUpDown,
  Home,
  Plus,
  CheckCircle,
  MapPin,
  Activity,
  FileText,
  Database
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  BarChart, 
  Bar, 
  ReferenceLine, 
  Cell 
} from "recharts";
import { purwakartaBranchData, UnitFC, Debtor, UNIT_CODES, LW325Pipeline, defaultLW325Data } from "./data";

const getTodayDateStr = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
import { generateHistoricalMockVisits } from "./mockGenerator";
import { collection, onSnapshot, setDoc, doc, getDocs, deleteDoc } from "firebase/firestore";
import { db } from "./lib/firebase";
import { handleFirestoreError, OperationType } from "./lib/firestore-errors";

export interface FCVisit {
  id: string;
  customerName: string;
  accountNumber: string;
  address: string;
  outstanding: number;
  setorPokok: number;
  bunga?: number;
  pipelineType: string;
  remarks: string;
  visitDate: string;
  isRencana?: boolean;
  createdAt?: number;
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(() => {
    return localStorage.getItem("lw325_quota_exceeded") === "true";
  });

  // Reactive state containing custom / live loaded units from Firestore
  const [rawUnits, setRawUnits] = useState<UnitFC[]>(() => {
    const cached = localStorage.getItem("fc_raw_units");
    return cached ? JSON.parse(cached) : purwakartaBranchData;
  });

  // Calculated units with metrics (synchronized and loaded dynamically)
  const [units, setUnits] = useState<UnitFC[]>(() => {
    const cached = localStorage.getItem("fc_units");
    return cached ? JSON.parse(cached) : purwakartaBranchData;
  });

  // Filter of active/non-deleted units for menus, dashboards, and dropdowns
  const activeUnits = useMemo(() => {
    return units.filter(u => !u.isDeleted);
  }, [units]);

  // Count distinct unit names for responsive counts
  const uniqueUnitNamesCount = useMemo(() => {
    return new Set(activeUnits.map(u => u.name)).size;
  }, [activeUnits]);
  
  // Navigation view switch state: 'landing' | 'dashboard' | 'unit-list' | 'unit-visits' | 'workspace-menu' | 'pipeline-lw325' | 'ranking-fc' | 'rka-target'
  const [currentView, setCurrentView] = useState<'landing' | 'dashboard' | 'unit-list' | 'unit-visits' | 'workspace-menu' | 'pipeline-lw325' | 'ranking-fc' | 'rka-target'>(() => {
    return (localStorage.getItem("currentView") as any) || 'landing';
  });
  const [showInlineAnalytics, setShowInlineAnalytics] = useState(() => {
    const saved = localStorage.getItem("showInlineAnalytics");
    return saved !== null ? saved === "true" : true;
  });
  
  // Search state for filtering units
  const [searchQuery, setSearchQuery] = useState<string>("");
  
  // State to trigger the detailed debtor modal overlay / active unit
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(() => {
    return localStorage.getItem("selectedUnitId");
  });

  // Sub-tabs in the unit detail/visits page
  const [activeUnitSubTab, setActiveUnitSubTab] = useState<'visits-list' | 'debtors-list'>('visits-list');

  // Unified visits list filter states
  const [filterUnitId, setFilterUnitId] = useState<string>(() => {
    return localStorage.getItem("filterUnitId") || "all";
  });
  const [formUnitId, setFormUnitId] = useState<string>(() => {
    return localStorage.getItem("formUnitId") || "unit-01";
  });
  const [formSetorPokok, setFormSetorPokok] = useState<string>("");
  const [formBunga, setFormBunga] = useState<string>("");

  // FC Officer Management state & modal declarations
  const [isAddFCModalOpen, setIsAddFCModalOpen] = useState(false);
  const [newFCName, setNewFCName] = useState("");
  const [newFCUnit, setNewFCUnit] = useState("");
  const [newFCCode, setNewFCCode] = useState("");
  const [newFCPhone, setNewFCPhone] = useState("");
  const [deactivatingFC, setDeactivatingFC] = useState<UnitFC | null>(null);

  const handleAddFC = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFCName.trim() || !newFCUnit.trim()) {
      alert("Nama Petugas dan Kantor Unit Kerja wajib diisi!");
      return;
    }

    try {
      const customId = `unit-${Date.now()}`;
      const codeValue = newFCCode.trim() || "4000";
      const uName = newFCUnit.trim().toUpperCase();
      const formattedName = uName.startsWith("BRI UNIT") ? uName : `BRI UNIT ${uName}`;

      const newUnit: UnitFC = {
        id: customId,
        name: formattedName,
        fcName: newFCName.trim(),
        fcPhone: newFCPhone.trim() || "-",
        totalOS: 0,
        isDeleted: false,
        code: codeValue
      } as any;

      if (localStorage.getItem("lw325_quota_exceeded") !== "true" && !quotaExceeded) {
        try {
          const newUnitDocRef = doc(db, "units", customId);
          await setDoc(newUnitDocRef, {
            id: customId,
            name: formattedName,
            fcName: newFCName.trim(),
            fcPhone: newFCPhone.trim() || "-",
            totalOS: 0,
            isDeleted: false,
            code: codeValue,
            createdAt: Date.now()
          });
        } catch (dbErr: any) {
          console.warn("Firestore save failed, falling back to local saving:", dbErr);
          if (dbErr?.code === 'resource-exhausted' || String(dbErr).toLowerCase().includes('quota') || String(dbErr).toLowerCase().includes('exhausted')) {
            setQuotaExceeded(true);
            localStorage.setItem("lw325_quota_exceeded", "true");
          }
        }
      }

      // Sync local state as well for instantaneous offline-first / local-fallback experience
      const updatedUnits = [...rawUnits, newUnit];
      setRawUnits(updatedUnits);
      localStorage.setItem("fc_raw_units", JSON.stringify(updatedUnits));

      // Register the code in local map dynamically
      UNIT_CODES[customId] = codeValue;

      alert(`Petugas FC "${newFCName.trim()}" di "${formattedName}" berhasil disimpan ke sistem!`);

      setIsAddFCModalOpen(false);
      setNewFCName("");
      setNewFCUnit("");
      setNewFCCode("");
      setNewFCPhone("");
    } catch (err: any) {
      console.error("Gagal menambahkan Petugas FC:", err);
      alert("Gagal menambahkan Petugas FC: " + (err.message || err));
    }
  };

  const handleDeactivateFC = async () => {
    if (!deactivatingFC) return;
    try {
      const targetId = deactivatingFC.id;
      const codeVal = (deactivatingFC as any).code || UNIT_CODES[targetId] || "4000";

      if (localStorage.getItem("lw325_quota_exceeded") !== "true" && !quotaExceeded) {
        try {
          const docRef = doc(db, "units", targetId);
          await setDoc(docRef, {
            id: targetId,
            name: deactivatingFC.name,
            fcName: deactivatingFC.fcName,
            fcPhone: deactivatingFC.fcPhone,
            totalOS: deactivatingFC.totalOS,
            isDeleted: true,
            code: codeVal,
            createdAt: Date.now()
          });
        } catch (dbErr: any) {
          console.warn("Firestore deactivate save failed, falling back to local:", dbErr);
          if (dbErr?.code === 'resource-exhausted' || String(dbErr).toLowerCase().includes('quota') || String(dbErr).toLowerCase().includes('exhausted')) {
            setQuotaExceeded(true);
            localStorage.setItem("lw325_quota_exceeded", "true");
          }
        }
      }

      // Sync local state
      const updatedUnits = rawUnits.map(ru => 
        ru.id === targetId ? { ...ru, isDeleted: true } : ru
      );
      setRawUnits(updatedUnits);
      localStorage.setItem("fc_raw_units", JSON.stringify(updatedUnits));
      setDeactivatingFC(null);
    } catch (err) {
      console.error("Gagal menghapus Petugas FC:", err);
    }
  };

  const [selectedMonth, setSelectedMonth] = useState<number>(() => {
    const val = localStorage.getItem("selectedMonth");
    return val ? parseInt(val, 10) : 6;
  });

  const [isSeeding, setIsSeeding] = useState(false);
  const [seedingProgress, setSeedingProgress] = useState(0);

  const handleResetAndSeedSimulationData = async () => {
    if (window.confirm("Apakah Anda yakin ingin memformat ulang database dan mengintegrasikan 300+ data simulasi riwayat kunjungan FC sejak Januari 2026?")) {
      setIsSeeding(true);
      setSeedingProgress(0);
      try {
        localStorage.removeItem("visits_cleared");
        // We will seed the Units first to ensure we have exactly 22 units/FCs
        const unitsList = purwakartaBranchData;
        for (let idx = 0; idx < unitsList.length; idx++) {
          const u = unitsList[idx];
          const uCode = u.id === "unit-01" ? "4348" : (UNIT_CODES[u.id] || "4350");
          await setDoc(doc(db, "units", u.id), {
            id: u.id,
            name: u.name,
            fcName: u.fcName,
            fcPhone: u.fcPhone,
            totalOS: u.totalOS,
            isDeleted: false,
            code: uCode,
            createdAt: Date.now()
          });
        }

        const mockCustomers = [
          { name: "Cucu Cahyana", address: "Jl. Veteran No. 12, Purwakarta", pipeline: "Kupedes" },
          { name: "H. Dadang Hendra", address: "Kampung Krajan RT 04/02, Bojong", pipeline: "Kupedes" },
          { name: "Tati Sumiati", address: "Cisereuh Blok B-12, Purwakarta", pipeline: "Kupedes" },
          { name: "Yanyan Iskandar", address: "Jl. Ipik Gandamanah No. 45, Purwakarta", pipeline: "KUR" },
          { name: "Deni Ramdani", address: "Desa Campakasari RT 02/01, Campaka", pipeline: "Kupedes" },
          { name: "Siti Masitoh", address: "Kampung Babakan RT 09/03, Pasawahan", pipeline: "KUR" },
          { name: "Asep Sunandar", address: "Jl. Raya Wanayasa No. 88, Wanayasa", pipeline: "Kupedes" },
          { name: "Entin Kartini", address: "Desa Cibatu Indah RT 12/04, Cibatu", pipeline: "Briguna" },
          { name: "Ade Hermawan", address: "Kampung Sukatani RT 01/01, Sukatani", pipeline: "Kupedes" },
          { name: "M. Yusuf Alamsyah", address: "Jl. Pramuka Gg. Melati No. 9, Jatiluhur", pipeline: "KUR" },
          { name: "Rina Marlina", address: "Kampung Cihuni RT 03/02, Maniis", pipeline: "Kupedes" },
          { name: "Agus Setiawan", address: "Kampung Plered Wetan RT 05/01, Plered", pipeline: "KUR" },
          { name: "Euis Rohayati", address: "Desa Tegalwaru RT 03/01, Tegalwaru", pipeline: "Kupedes" },
          { name: "Ujang Suherman", address: "Kampung Darangdan RT 08/04, Darangdan", pipeline: "Kupedes" },
          { name: "Sri Wahyuni", address: "Perum Graha Purwakarta Blok C-4, Purwakarta", pipeline: "KUR" }
        ];

        const remarksOptions = {
          "Selesai": [
            "Nasabah kooperatif, melakukan setor pokok tunai.",
            "Setoran lunas bulan ini disetor langsung lewat FC.",
            "Setoran titipan diserahkan, sudah diinput ke sistem.",
            "Bayar lunas untuk tunggakan bulan berjalan."
          ],
          "Janji Bayar": [
            "Nasabah berjanji akan bayar tanggal 20 bulan ini.",
            "Komitmen setoran tanggal 25 setelah gajian keluarga.",
            "Minta penundaan sampai akhir bulan karena kendala usaha.",
            "Menjanjikan pembayaran lunas di kantor unit hari Senin."
          ],
          "Belum Ditemui": [
            "Rumah kosong, keluarga sedang di luar kota.",
            "Nasabah tidak ada di tempat, hanya bertemu tetangga.",
            "Toko tutup, info tetangga sedang belanja ke Bandung.",
            "Sudah dikunjungi tapi pagar dikunci rapat."
          ],
          "Menolak Bayar": [
            "Nasabah komplain bunga tinggi, menolak ditagih.",
            "Marah-marah dan beralasan usaha gulung tikar.",
            "Menghindar dan menolak menemui petugas FC.",
            "Beralasan sedang mengajukan restrukturisasi kredit."
          ]
        };

        const generated: FCVisit[] = [];
        const activeUnitsList = purwakartaBranchData; // 22 units/FCs
        const monthsRange = [1, 2, 3, 4, 5, 6];

        monthsRange.forEach(m => {
          const mStr = String(m).padStart(2, "0");
          activeUnitsList.forEach((unit, uIdx) => {
            // Generate 3 visits per month per unit
            const numVisits = 3; 
            for (let i = 1; i <= numVisits; i++) {
              // Date spread between 02 to 28
              const d = 2 + (uIdx * 3 + i * 5) % 25;
              const dateStr = `2026-${mStr}-${String(d).padStart(2, '0')}`;
              
              // Select mock customer
              const customerIdx = (uIdx * 7 + m * 5 + i * 11) % mockCustomers.length;
              const cust = mockCustomers[customerIdx];
              
              // Seed outstanding and setting payments
              const outstanding = 15000000 + ((uIdx * m * 333) % 5) * 8500000;
              let setorPokok = 0;
              let status: 'Selesai' | 'Janji Bayar' | 'Belum Ditemui' | 'Menolak Bayar' = "Selesai";
              
              // Distribution mapping
              const rnd = (uIdx * 13 + m * 7 + i * 23) % 100;
              if (rnd < 60) {
                status = "Selesai";
                setorPokok = 1500000 + ((uIdx * 300000 + i * 250000) % 5500000);
              } else if (rnd < 85) {
                status = "Janji Bayar";
              } else if (rnd < 96) {
                status = "Belum Ditemui";
              } else {
                status = "Menolak Bayar";
              }

              const remarksPool = remarksOptions[status];
              const remark = remarksPool[(uIdx + m + i) % remarksPool.length];

              const vId = `sim-v-${unit.id}-${mStr}-${d}-${i}`;
              generated.push({
                id: vId,
                customerName: cust.name + ` (${unit.fcName.split(" ")[0]})`,
                accountNumber: `32900100${mStr}${uIdx}${i}01`,
                address: cust.address,
                outstanding,
                setorPokok,
                pipelineType: cust.pipeline,
                remarks: remark,
                visitDate: dateStr,
                isRencana: false,
                createdAt: Date.now() - (6 - m) * 30 * 24 * 3600 * 1000
              });
            }

            // Also seed 1 simulated planned visit (Rencana Kunjungan)
            const planDay = 15 + (uIdx % 12);
            const planId = `sim-v-${unit.id}-${mStr}-${planDay}-plan`;
            generated.push({
              id: planId,
              customerName: `Calon Debitur ${unit.fcName.split(" ")[0]} #${planDay}`,
              accountNumber: "-",
              address: `Kampung Baru No. ${planDay}, Purwakarta`,
              outstanding: 35000000,
              setorPokok: 0,
              pipelineType: "Kupedes",
              remarks: "Rencana saringan penagihan kelolaan.",
              visitDate: `2026-${mStr}-${String(planDay).padStart(2, '0')}`,
              isRencana: true,
              createdAt: Date.now()
            });
          });
        });

        const totalDocs = generated.length;
        console.log(`Total generated simulation records: ${totalDocs}`);

        // Write batch packages to Firestore
        const batchSize = 15;
        for (let i = 0; i < totalDocs; i += batchSize) {
          const slice = generated.slice(i, i + batchSize);
          await Promise.all(
            slice.map(v => 
              setDoc(doc(db, "visits", v.id), {
                ...v,
                unitId: v.id.split("-")[2] // Extract the original unitId from generated id
              })
            )
          );
          const progress = Math.round(((i + slice.length) / totalDocs) * 100);
          setSeedingProgress(progress);
        }

        alert(`Sukses mengintegrasikan ${totalDocs} riwayat kunjungan FC dari Januari s.d Juni 2026 ke dalam database Firestore secara realtime!`);
      } catch (err) {
        console.error("Error seeding simulation data:", err);
        alert("Gagal mengintegrasikan data simulasi: " + err);
      } finally {
        setIsSeeding(false);
      }
    }
  };
  
  const monthsList = useMemo(() => [
    { value: 1, name: "Januari" },
    { value: 2, name: "Februari" },
    { value: 3, name: "Maret" },
    { value: 4, name: "April" },
    { value: 5, name: "Mei" },
    { value: 6, name: "Juni" },
    { value: 7, name: "Juli" },
    { value: 8, name: "Agustus" },
    { value: 9, name: "September" },
    { value: 10, name: "Oktober" },
    { value: 11, name: "November" },
    { value: 12, name: "Desember" }
  ], []);

  const defaultVisits = useMemo(() => {
    const map: Record<string, FCVisit[]> = {};
    purwakartaBranchData.forEach(u => {
      map[u.id] = [];
    });
    return map;
  }, []);

  // Pre-generate unit visits on first load using reactive Firestore state with local fallback
  const [visits, setVisits] = useState<Record<string, FCVisit[]>>(() => {
    const cached = localStorage.getItem("fc_visits");
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (e) {
        console.error("Failed to parse cached visits", e);
      }
    }
    const clearedVisits: Record<string, FCVisit[]> = {};
    purwakartaBranchData.forEach(u => {
      clearedVisits[u.id] = [];
    });
    return clearedVisits;
  });

  // Persist settings changes locally
  useEffect(() => {
    localStorage.setItem("currentView", currentView);
  }, [currentView]);

  useEffect(() => {
    localStorage.setItem("showInlineAnalytics", String(showInlineAnalytics));
  }, [showInlineAnalytics]);



  useEffect(() => {
    if (selectedUnitId) {
      localStorage.setItem("selectedUnitId", selectedUnitId);
    } else {
      localStorage.removeItem("selectedUnitId");
    }
  }, [selectedUnitId]);

  useEffect(() => {
    localStorage.setItem("filterUnitId", filterUnitId);
  }, [filterUnitId]);

  useEffect(() => {
    localStorage.setItem("formUnitId", formUnitId);
  }, [formUnitId]);

  useEffect(() => {
    localStorage.setItem("selectedMonth", String(selectedMonth));
  }, [selectedMonth]);

  // Local/Offline-first data persistence synchronizers:
  useEffect(() => {
    localStorage.setItem("fc_visits", JSON.stringify(visits));
  }, [visits]);

  useEffect(() => {
    localStorage.setItem("fc_raw_units", JSON.stringify(rawUnits));
  }, [rawUnits]);

  // Firestore Initialization / One-time Seeding for Custom FC units/officers
  useEffect(() => {
    if (localStorage.getItem("lw325_quota_exceeded") === "true" || quotaExceeded) {
      return;
    }
    const seedUnitsIfEmpty = async () => {
      try {
        const unitsCollection = collection(db, "units");
        const snapshot = await getDocs(unitsCollection);
        if (snapshot.empty) {
          console.log("Seeding initial FC units to empty Firestore database...");
          for (const u of purwakartaBranchData) {
            const uCode = u.id === "unit-01" ? "4348" : (UNIT_CODES[u.id] || "4350");
            await setDoc(doc(db, "units", u.id), {
              id: u.id,
              name: u.name,
              fcName: u.fcName,
              fcPhone: u.fcPhone,
              totalOS: u.totalOS,
              isDeleted: false,
              code: uCode,
              createdAt: Date.now()
            });
          }
        }
      } catch (err) {
        console.error("Gagal melakukan seeding inisialisasi unit:", err);
      }
    };
    seedUnitsIfEmpty();
  }, [quotaExceeded]);

  // Firestore Real-Time Subscription for custom FC units/officers
  useEffect(() => {
    if (localStorage.getItem("lw325_quota_exceeded") === "true" || quotaExceeded) {
      console.log("Firestore quota exceeded (units fallback active).");
      return;
    }
    const unitsCollection = collection(db, "units");
    const unsubscribeUnits = onSnapshot(unitsCollection, (snapshot) => {
      if (snapshot.empty) {
        setRawUnits([]);
        return;
      }
      const list: UnitFC[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        list.push({
          id: docSnap.id,
          name: data.name || "",
          fcName: data.fcName || "",
          fcPhone: data.fcPhone || "",
          totalOS: Number(data.totalOS) || 0,
          cumulativePayments: 0,
          cumulativeVisits: 0,
          todayPayments: 0,
          todayVisits: 0,
          debtors: [],
          isDeleted: !!data.isDeleted,
          code: data.code || UNIT_CODES[docSnap.id] || "4000"
        } as any);
      });
      
      list.sort((a, b) => a.name.localeCompare(b.name, "id"));
      setRawUnits(list);
      localStorage.setItem("fc_raw_units", JSON.stringify(list));
    }, (error) => {
      console.error("Gagal menyinkronkan data petugas FC:", error);
      const isQuota = error?.code === 'resource-exhausted' || 
                      String(error).toLowerCase().includes('quota') || 
                      String(error).toLowerCase().includes('exhausted');
      if (isQuota) {
        setQuotaExceeded(true);
        localStorage.setItem("lw325_quota_exceeded", "true");
      }
    });

    return () => unsubscribeUnits();
  }, [quotaExceeded]);

  // Firestore Synchronization and Real-Time Subscription with Robust Merging
  useEffect(() => {
    if (localStorage.getItem("lw325_quota_exceeded") === "true" || quotaExceeded) {
      console.log("Firestore quota exceeded (visits fallback active).");
      return;
    }
    const visitsCollection = collection(db, "visits");
    const unsubscribe = onSnapshot(visitsCollection, (snapshot) => {
      const mergedVisits: Record<string, FCVisit[]> = {};
      
      // Seed keys
      rawUnits.forEach(u => {
        mergedVisits[u.id] = [];
      });
      purwakartaBranchData.forEach(u => {
        mergedVisits[u.id] = [];
      });

      // Track seen signatures to eliminate duplicate records from Firestore
      const seenSignatures = new Set<string>();

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const unitId = data.unitId || "unit-01";
        const vItem: FCVisit = {
          id: docSnap.id,
          customerName: data.customerName || "",
          accountNumber: data.accountNumber || "-",
          address: data.address || "",
          outstanding: Number(data.outstanding) || 0,
          setorPokok: Number(data.setorPokok) || 0,
          bunga: data.bunga !== undefined ? Number(data.bunga) : undefined,
          pipelineType: data.pipelineType || "",
          remarks: data.remarks || "",
          visitDate: data.visitDate || getTodayDateStr(),
          isRencana: data.isRencana ?? false,
          createdAt: data.createdAt
        };

        const key = (vItem.accountNumber && vItem.accountNumber !== "-")
          ? vItem.accountNumber.trim()
          : vItem.customerName.toLowerCase().trim();
        const signature = `${unitId}_${key}_${vItem.visitDate}_${vItem.isRencana ? "rencana" : "realisasi"}`;

        if (seenSignatures.has(signature) || seenSignatures.has(docSnap.id)) {
          return; // Skip duplicate record from Firestore
        }
        seenSignatures.add(signature);
        seenSignatures.add(docSnap.id);

        if (!mergedVisits[unitId]) {
          mergedVisits[unitId] = [];
        }
        mergedVisits[unitId].push(vItem);
      });

      setVisits(mergedVisits);
      localStorage.setItem("fc_visits", JSON.stringify(mergedVisits));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, "visits");
      const isQuota = error?.code === 'resource-exhausted' || 
                      String(error).toLowerCase().includes('quota') || 
                      String(error).toLowerCase().includes('exhausted');
      if (isQuota) {
        setQuotaExceeded(true);
        localStorage.setItem("lw325_quota_exceeded", "true");
      }
    });

    return () => unsubscribe();
  }, [rawUnits, quotaExceeded]);

  // Recalculate dynamic aggregate metrics and reflect modifications across devices
  useEffect(() => {
    const calculated = rawUnits.map((baseUnit) => {
      const unitVisits = visits[baseUnit.id] || [];
      
      // Filter executed visits (completed visits) in the selected month
      const monthStr = String(selectedMonth).padStart(2, "0");
      const completedVisits = unitVisits.filter(v => {
        const plans = v.isRencana === true || String(v.isRencana) === 'true';
        if (plans) return false;
        if (!v.visitDate) return false;
        const parts = v.visitDate.split('-');
        if (parts.length >= 2) {
          const m = parts[1].padStart(2, '0');
          return m === monthStr;
        }
        return v.visitDate.substring(5, 7) === monthStr;
      });
      
      const cumulativePayments = completedVisits.reduce((sum, v) => sum + (Number(v.setorPokok) || 0), 0);
      const cumulativeVisits = completedVisits.length;
      
      const todayDateStr = getTodayDateStr();
      const todayPayments = completedVisits
        .filter(v => v.visitDate === todayDateStr)
        .reduce((sum, v) => sum + (Number(v.setorPokok) || 0), 0);
      const todayVisits = completedVisits
        .filter(v => v.visitDate === todayDateStr)
        .length;

      // Dynamic derivation of bad-debtors list associated with this unit
      const debtors: Debtor[] = [];
      const seenNames = new Set<string>();
      
      unitVisits.forEach((v) => {
        if (!v.customerName) return;
        const cleanName = v.customerName.trim();
        if (!seenNames.has(cleanName)) {
          seenNames.add(cleanName);
          
          let status: Debtor['lastVisitStatus'] = 'Belum Dikunjungi';
          if (!v.isRencana) {
            if (v.setorPokok > 0) {
              status = 'Selesai';
            } else if (v.remarks.toLowerCase().includes("tolak") || v.remarks.toLowerCase().includes("menolak")) {
              status = 'Menolak Bayar';
            } else if (v.remarks.toLowerCase().includes("janji") || v.remarks.toLowerCase().includes("komitmen")) {
              status = 'Janji Bayar';
            } else {
              status = 'Belum Ditemui';
            }
          } else {
            status = 'Belum Dikunjungi';
          }
          
          debtors.push({
            id: `debtor-${v.id}`,
            name: cleanName,
            outstanding: v.outstanding || 0,
            daysOverdue: 180,
            lastVisitStatus: status,
            lastVisitDate: v.visitDate || todayDateStr,
            address: v.address || ""
          });
        }
      });

      return {
        ...baseUnit,
        cumulativePayments,
        cumulativeVisits,
        todayPayments,
        todayVisits,
        debtors
      };
    });

    setUnits(calculated);
    localStorage.setItem("fc_units", JSON.stringify(calculated));
  }, [rawUnits, visits, selectedMonth]);

  // Form input states for adding visits
  const [formName, setFormName] = useState("");
  const [formAccount, setFormAccount] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formOutstanding, setFormOutstanding] = useState("");
  const [formPipeline, setFormPipeline] = useState("Kupedes");
  const [formRemarks, setFormRemarks] = useState("");
  const [formDate, setFormDate] = useState(getTodayDateStr());
  const [formError, setFormError] = useState("");
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  const handleAddVisit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formName.trim() || !formAddress.trim() || !formOutstanding || !formRemarks.trim()) {
      setFormError("Semua kolom bertanda bintang (*) wajib diisi!");
      return;
    }
    
    const outstandingNum = parseFloat(formOutstanding);
    if (isNaN(outstandingNum) || outstandingNum <= 0) {
      setFormError("Outstanding (OS) harus berupa angka positif!");
      return;
    }

    const setorPokokNum = parseFloat(formSetorPokok) || 0;
    if (setorPokokNum < 0) {
      setFormError("Setor pokok tidak boleh kurang dari 0!");
      return;
    }

    const bungaNum = formBunga.trim() ? parseFloat(formBunga) : undefined;
    if (bungaNum !== undefined && (isNaN(bungaNum) || bungaNum < 0)) {
      setFormError("Bunga tidak boleh kurang dari 0!");
      return;
    }
    
    const newVisit: FCVisit = {
      id: `v-custom-${formUnitId}-${Date.now()}`,
      customerName: formName,
      accountNumber: formAccount.trim() || "-",
      address: formAddress,
      outstanding: outstandingNum,
      setorPokok: setorPokokNum,
      bunga: bungaNum,
      pipelineType: formPipeline,
      remarks: formRemarks,
      visitDate: formDate || getTodayDateStr(),
      isRencana: false,
      createdAt: Date.now()
    };
    
    // Update visits state
    setVisits(prev => ({
      ...prev,
      [formUnitId]: [newVisit, ...(prev[formUnitId] || [])]
    }));

    // Persist to firestore (only if cloud limits aren't exceeded)
    if (localStorage.getItem("lw325_quota_exceeded") !== "true" && !quotaExceeded) {
      setDoc(doc(db, "visits", newVisit.id), {
        ...newVisit,
        unitId: formUnitId
      }).catch(e => {
        handleFirestoreError(e, OperationType.WRITE, `visits/${newVisit.id}`);
        const isQuota = e?.code === 'resource-exhausted' || 
                        String(e).toLowerCase().includes('quota') || 
                        String(e).toLowerCase().includes('exhausted');
        if (isQuota) {
          setQuotaExceeded(true);
          localStorage.setItem("lw325_quota_exceeded", "true");
        }
      });
    }
    
    // Clear form inputs
    setFormName("");
    setFormAccount("");
    setFormAddress("");
    setFormOutstanding("");
    setFormSetorPokok("");
    setFormBunga("");
    setFormPipeline("Kupedes");
    setFormRemarks("");
    setFormDate(getTodayDateStr());
    setFormError("");
    
    // Show success feedback toast
    setShowSuccessToast(true);
    setTimeout(() => {
      setShowSuccessToast(false);
    }, 4000);
  };

  // Formatter for Indonesian currency
  const formatRupiah = (value: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(value);
  };

  // Helper for short numeric displays (e.g. 15 Juta)
  const formatRpShort = (val: number) => {
    if (val >= 1000000000) {
      return `Rp ${(val / 1000000000).toFixed(1)} M`;
    }
    if (val >= 1000000) {
      return `Rp ${(val / 1000000).toFixed(0)} Jt`;
    }
    return `Rp ${val.toLocaleString("id-ID")}`;
  };

  // Memoized top aggregate metrics derived from active units
  const metrics = useMemo(() => {
    let totalOS = 0;
    let totalPetugas = activeUnits.length;
    let cumulativePayments = 0;
    let cumulativeVisits = 0;
    let todayPayments = 0;
    let todayVisits = 0;

    activeUnits.forEach(unit => {
      totalOS += unit.totalOS;
      cumulativePayments += unit.cumulativePayments;
      cumulativeVisits += unit.cumulativeVisits;
      todayPayments += unit.todayPayments;
      todayVisits += unit.todayVisits;
    });

    return {
      totalOS,
      totalPetugas,
      cumulativePayments,
      cumulativeVisits,
      todayPayments,
      todayVisits
    };
  }, [activeUnits]);

  // Memoized LW325 statistics for Dashboard integration
  const lw325Stats = useMemo(() => {
    try {
      const statsStr = localStorage.getItem("lw325_stats");
      if (statsStr) {
        return JSON.parse(statsStr);
      }
      
      // Fallback to legacy
      const cachedPipelinesStr = localStorage.getItem("lw325_pipelines");
      const pipelines = cachedPipelinesStr ? (JSON.parse(cachedPipelinesStr) as any[]) : [];
      const totalCount = pipelines.length;
      const totalOS = pipelines.reduce((sum, item) => {
        const val = item.sisaPokok || item.saldoAlihTagih || 0;
        return sum + val;
      }, 0);
      const dataMonth = localStorage.getItem("lw325_dataMonth") || "Juni";
      const uploadedAt = localStorage.getItem("lw325_uploadedAt") || "Sistem Bawaan";
      return { totalCount, totalOS, dataMonth, uploadedAt };
    } catch (e) {
      console.error("Gagal mendapatkan statistik LW325 untuk dashboard:", e);
      return { totalCount: 0, totalOS: 0, dataMonth: "Juni", uploadedAt: "Sistem Bawaan" };
    }
  }, [currentView]);

  // Associate unit ID with a 4-digit code and custom uppercase name
  const getUnitDisplayInfo = (unit: UnitFC) => {
    const code = (unit as any).code || UNIT_CODES[unit.id] || "4000";
    
    // Format name to uppercase, remove prefixes, suffix with Purwakarta
    let cleanName = unit.name.replace(/^(BRI Unit\s+)/i, "").toUpperCase();
    if (!cleanName.includes("PURWAKARTA")) {
      cleanName = `${cleanName} PURWAKARTA`;
    }
    
    return { code, cleanName };
  };

  // Filtered list of units based on search inputs (matches name, fc, or code)
  const filteredUnits = useMemo(() => {
    return activeUnits.filter(unit => {
      const { code, cleanName } = getUnitDisplayInfo(unit);
      return (
        cleanName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        unit.fcName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        code.includes(searchQuery)
      );
    });
  }, [activeUnits, searchQuery]);

  // Selected Unit info for the modal display
  const selectedUnit = useMemo(() => {
    if (!selectedUnitId) return null;
    return units.find(u => u.id === selectedUnitId) || null;
  }, [units, selectedUnitId]);

  // Flatten code visits so we can display overall visits in a single list
  const allVisits = useMemo(() => {
    const list: (FCVisit & { unitId: string; unitName: string; fcName: string; fcPhone: string; code: string })[] = [];
    Object.entries(visits).forEach(([unitId, visitItems]) => {
      const u = units.find(unit => unit.id === unitId);
      if (!u || u.isDeleted) return; // Skip deleted or inactive units/FCs
      
      const unitName = u.name;
      const fcName = u.fcName;
      const fcPhone = u.fcPhone;
      
      const code = UNIT_CODES[unitId] || "4000";

      (visitItems as FCVisit[]).forEach(vi => {
        list.push({
          ...vi,
          unitId,
          unitName: unitName.replace(/^(BRI Unit\s+)/i, "").toUpperCase(),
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

      const tsA = getTimestamp(a);
      const tsB = getTimestamp(b);
      if (tsA !== tsB) {
        return tsB - tsA;
      }

      const dateComparison = b.visitDate.localeCompare(a.visitDate);
      if (dateComparison !== 0) return dateComparison;

      return b.id.localeCompare(a.id);
    });
  }, [visits, units]);

  // Filtered visits list based on selected filterUnitId dropdown selection
  const filteredVisits = useMemo(() => {
    if (filterUnitId === "all") {
      return allVisits;
    }
    return allVisits.filter(v => v.unitId === filterUnitId);
  }, [allVisits, filterUnitId]);

  // Compute how many total visits were conducted by all FC officers today
  const totalVisitsToday = useMemo(() => {
    let total = 0;
    const todayStr = getTodayDateStr();
    Object.values(visits).forEach(vList => {
      total += (vList as FCVisit[]).filter(v => v.visitDate === todayStr).length;
    });
    return total;
  }, [visits]);

  // Dynamic daily payments trend for January to December from real-time visits
  const dailyPaymentsTrend = useMemo(() => {
    const monthName = monthsList.find(m => m.value === selectedMonth)?.name || "Juni";
    const monthStr = String(selectedMonth).padStart(2, "0");
    const monthDays: Record<number, number> = {
      1: 31, 2: 28, 3: 31, 4: 30, 5: 31, 6: 30,
      7: 31, 8: 31, 9: 30, 10: 31, 11: 30, 12: 31
    };
    const daysCount = monthDays[selectedMonth] || 30;
    const result = [];
    
    for (let d = 1; d <= daysCount; d++) {
      const dayStr = String(d).padStart(2, "0");
      const dateKey = `2026-${monthStr}-${dayStr}`;
      
      const totalForDay = allVisits
        .filter(v => v.visitDate === dateKey && !v.isRencana)
        .reduce((sum, v) => sum + (v.setorPokok || 0), 0);
        
      result.push({
        day: `${dayStr} ${monthName}`,
        amount: totalForDay
      });
    }
    return result;
  }, [selectedMonth, monthsList, allVisits]);

  // Calculation for average daily payments (dotted reference line status)
  const averageDailyPayment = useMemo(() => {
    const total = dailyPaymentsTrend.reduce((sum, item) => sum + item.amount, 0);
    return total > 0 ? total / dailyPaymentsTrend.length : 0;
  }, [dailyPaymentsTrend]);

  // Payments per Unit (Top Units display sorted descending)
  const unitPaymentsData = useMemo(() => {
    return units.map(unit => {
      const { code, cleanName } = getUnitDisplayInfo(unit);
      const scaledPayments = unit.cumulativePayments || 0;
      return {
        unitId: unit.id,
        shortName: cleanName.replace(" PURWAKARTA", ""),
        fullName: cleanName,
        code,
        paymentsNum: scaledPayments,
        paymentsFormatted: formatRupiah(scaledPayments)
      };
    }).sort((a, b) => b.paymentsNum - a.paymentsNum);
  }, [units]);

  // Recharts Custom Tooltips for brand polish
  const CustomTooltipDaily = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 text-white p-3 rounded-lg shadow-md border border-slate-700 text-xs font-sans">
          <p className="font-semibold text-slate-300 mb-1">{payload[0].payload.day}</p>
          <p className="font-bold text-orange-400">
            Penyetoran: <span className="font-mono">{formatRupiah(payload[0].value)}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  const CustomTooltipUnit = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900 text-white p-3 rounded-lg shadow-md border border-slate-700 text-xs font-sans">
          <p className="font-semibold text-slate-300 mb-1">{data.fullName}</p>
          <p className="text-slate-400 text-[10px]">Kode Unit: {data.code}</p>
          <p className="font-bold text-emerald-400 mt-1">
            Total Setor (MTD): <span className="font-mono">{formatRupiah(payload[0].value)}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  // 1. Return the gorgeous, picture-like landing page when currentView is 'landing'
  if (currentView === 'landing') {
    return (
      <div className="min-h-screen bg-[#EAEFF5] flex items-center justify-center p-4 md:p-8 font-sans select-none">
        {/* Rounded gradient backdrop container resembling the user's attachment */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="w-full max-w-6xl rounded-[40px] bg-gradient-to-br from-[#0c4a85] via-[#00529C] to-[#0a6bc0] p-8 sm:p-12 md:p-16 text-white shadow-[0_25px_65px_rgba(0,82,156,0.18)] relative overflow-hidden flex flex-col justify-between min-h-[620px] border border-white/10"
        >
          {/* Ambient blur lights */}
          <div className="absolute -top-12 -left-12 w-[350px] h-[350px] bg-white/5 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute -bottom-16 -right-16 w-[350px] h-[350px] bg-[#F7941D]/15 rounded-full blur-[100px] pointer-events-none" />

          {/* BRANDING SECTION */}
          <div className="flex items-center justify-center space-x-2 text-white font-sans text-xs uppercase tracking-widest opacity-95 mb-3">
            <span className="font-extrabold text-xl tracking-tighter bg-white text-[#00529C] px-3.5 py-1 rounded-2xl shadow-xs">BRI</span>
            <span className="border-l border-white/20 h-5 mx-2"></span>
            <span className="font-bold text-blue-100 tracking-wider">KC PURWAKARTA</span>
          </div>

          {/* MAIN TITLES */}
          <div className="text-center mt-2 mb-2">
            <h2 className="text-white text-2xl sm:text-3xl md:text-4xl font-black text-center tracking-tight leading-none uppercase font-sans drop-shadow-md">
              Dashboard Monitoring Field collection
            </h2>
            <p className="text-blue-105/80 text-xs sm:text-sm md:text-base text-center font-bold tracking-wide mt-2.5 font-sans">
              Bank BRI Kantor Cabang Purwakarta
            </p>
          </div>

          {/* GLASSMORPHIC CONTAINER IN THE CENTER WITH COHESIVE BOXES */}
          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-[32px] p-6 sm:p-8 md:p-10 max-w-4xl mx-auto shadow-2xl w-full my-8">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
              
              {/* Box 1: TOTAL BAYAR BULAN INI (Larger card: md:col-span-5) */}
              <div className="md:col-span-5 bg-white/5 border border-white/10 rounded-[24px] p-6 relative flex flex-col justify-between overflow-hidden shadow-inner">
                <div className="absolute top-[-30%] right-[-20%] w-[130px] h-[130px] bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
                
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase text-blue-100/70 tracking-widest font-sans">
                      Total Bayar Bulan Ini
                    </span>
                    <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shadow-xs">
                      <span className="text-emerald-300 font-bold text-xs">↗</span>
                    </div>
                  </div>
                  
                  {/* Huge glowing neon green payment */}
                  <div className="text-2xl sm:text-3xl font-black text-[#10b981] font-mono tracking-tight my-4 drop-shadow-[0_2px_12px_rgba(16,185,129,0.35)]">
                    {formatRupiah(metrics.cumulativePayments)}
                  </div>
                </div>
                
                <div className="text-[10.5px] font-extrabold uppercase text-[#10b981] bg-emerald-500/15 border border-emerald-500/25 px-3 py-1.5 rounded-xl font-sans inline-flex items-center gap-1.5 self-start mt-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>{metrics.cumulativeVisits} Kunjungan Terlaksana</span>
                </div>
              </div>

              {/* Box 2: TOTAL BAYAR HARI INI (Larger card: md:col-span-4) */}
              <div className="md:col-span-4 bg-white/5 border border-white/10 rounded-[24px] p-6 relative flex flex-col justify-between overflow-hidden shadow-inner">
                <div className="absolute top-[-30%] right-[-20%] w-[130px] h-[130px] bg-blue-400/15 rounded-full blur-2xl pointer-events-none" />
                
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase text-blue-100/70 tracking-widest font-sans">
                      Total Bayar Hari Ini
                    </span>
                    <div className="w-8 h-8 rounded-full bg-blue-500/20 border border-blue-500/30 flex items-center justify-center shadow-xs">
                      <span className="text-blue-300 font-bold text-xs">●</span>
                    </div>
                  </div>
                  
                  {/* Glowing white money */}
                  <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight my-4 drop-shadow-[0_2px_8px_rgba(255,255,255,0.15)]">
                    {formatRupiah(metrics.todayPayments)}
                  </div>
                </div>
                
                <div className="text-[10.5px] font-bold text-blue-200 bg-blue-500/15 border border-blue-500/25 px-3 py-1.5 rounded-xl font-sans inline-flex items-center gap-1.5 self-start mt-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-400"></span>
                  <span>{totalVisitsToday} Kunjungan Hari Ini</span>
                </div>
              </div>

              {/* Box 3: FIELD COLLECTION (Smaller, Clickable card: md:col-span-3) */}
              <motion.div
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setCurrentView('workspace-menu');
                }}
                className="md:col-span-3 bg-white/10 hover:bg-white/20 border border-white/20 hover:border-white/40 rounded-[24px] p-6 relative flex flex-col justify-between cursor-pointer transition-all shadow-md group border-dashed"
              >
                <div className="absolute top-[-30%] right-[-20%] w-[130px] h-[130px] bg-[#F7941D]/15 rounded-full blur-2xl pointer-events-none" />
                
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-extrabold uppercase text-blue-105 tracking-widest font-sans">
                      Field Collection
                    </span>
                    <div className="w-7 h-7 rounded-full bg-[#F7941D]/25 border border-[#F7941D]/35 flex items-center justify-center shadow-xs group-hover:bg-[#F7941D]/40">
                      <span className="text-[#F7941D] font-black text-xs font-sans">→</span>
                    </div>
                  </div>
                  
                  <div className="text-base sm:text-lg font-black text-[#F7941D] tracking-wide uppercase leading-tight font-sans mt-3">
                    18 UNIT KERJA
                  </div>
                </div>
                
                <div className="text-[9.5px] uppercase tracking-wider font-extrabold text-blue-105 mt-4 flex items-center gap-1 group-hover:translate-x-1.5 transition-transform self-start">
                  <span>Masuk Sistem</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#F7941D]" />
                </div>
              </motion.div>

            </div>

            {/* Added: LW325 Dashboard Integration */}
            <div className="mt-5 pt-5 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-3.5 col-span-12">
                <div className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-orange-400">
                  <Database className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-[11px] font-extrabold uppercase text-orange-200 tracking-wider font-sans">
                    Arsip Pipeline BRISIM LW325
                  </h4>
                  <p className="text-[10px] text-blue-100 flex items-center gap-1.5 mt-0.5">
                    <span>Mtd Bulan: <strong>{lw325Stats.dataMonth} 2026</strong></span>
                    <span className="text-white/20">•</span>
                    <span>Sumber: <span className="italic">{lw325Stats.uploadedAt}</span></span>
                  </p>
                </div>
              </div>
              
              <div className="flex flex-wrap gap-2 sm:gap-3 items-center">
                <div className="bg-white/5 border border-white/10 px-4 py-2.5 rounded-2xl flex flex-col justify-center shadow-xs">
                  <span className="text-[9px] font-bold text-blue-200 uppercase tracking-wide">Total Debitur</span>
                  <span className="text-xs font-extrabold text-white font-mono">{lw325Stats.totalCount.toLocaleString('id-ID')} Nasabah</span>
                </div>
                <div className="bg-white/5 border border-white/10 px-4 py-2.5 rounded-2xl flex flex-col justify-center shadow-xs">
                  <span className="text-[9px] font-bold text-blue-200 uppercase tracking-wide">Sisa Pokok</span>
                  <span className="text-xs font-extrabold text-orange-300 font-mono">{formatRupiah(lw325Stats.totalOS)}</span>
                </div>
              </div>
            </div>

          </div>

          {/* INTEGRATED INLINE GRAPHICS - ALWAYS VISIBLE */}
          <div id="inline-analytics-section" className="mt-8 pt-6 border-t border-white/10 w-full overflow-hidden">
            
            {/* Header with Monthly Selector Dropdown */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-3">
              <div>
                <h2 className="text-sm font-black text-white tracking-widest uppercase flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#F7941D] inline-block animate-pulse"></span>
                  Visual Grafik Kerja Kolektif ({monthsList.find(m => m.value === selectedMonth)?.name} 2026)
                </h2>
                <p className="text-[10px] text-blue-100/80">
                  Saring grafik real-time bulanan dari {units.length} Petugas Field Collector ({uniqueUnitNamesCount} Unit Kerja)
                </p>
              </div>
              <div className="flex items-center gap-2 bg-white/10 p-1 rounded-2xl border border-white/20 self-stretch sm:self-auto justify-between sm:justify-start">
                <span className="text-[10px] uppercase tracking-wider font-extrabold text-blue-100 px-2.5">Pilih Bulan:</span>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="bg-[#00529C] text-white text-[11px] font-black px-3.5 py-1.5 rounded-xl border border-white/30 focus:outline-none focus:ring-1 focus:ring-[#F7941D] cursor-pointer"
                >
                  {monthsList.map(m => (
                    <option key={m.value} value={m.value} className="bg-[#0c4a85] text-white">
                      {m.name} 2026
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  
                  {/* Graphic 1: Average payment per day in the month */}
                  <div className="bg-white/10 backdrop-blur-md p-6 rounded-[28px] border border-white/15 shadow-xl text-white">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-white/10 gap-2">
                      <div>
                        <h3 className="font-extrabold text-xs tracking-wider uppercase text-white flex items-center gap-1.5 font-sans">
                          <TrendingDown className="w-4 h-4 text-[#F7941D]" />
                          Pembayaran di Bulan {monthsList.find(m => m.value === selectedMonth)?.name}
                        </h3>
                        <p className="text-[10px] text-blue-100 font-sans mt-0.5">Analisis harian real-time pembayaran {monthsList.find(m => m.value === selectedMonth)?.name} 2026</p>
                      </div>
                      <div className="bg-[#F7941D]/20 border border-[#F7941D]/35 text-white px-2.5 py-1 rounded text-[11px] font-semibold font-mono">
                        Rata-rata: {formatRpShort(averageDailyPayment)}/Hari
                      </div>
                    </div>

                    <div className="h-[260px] w-full text-white">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={dailyPaymentsTrend} margin={{ top: 10, right: 15, left: -5, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorPaymentsInline" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#ffffff" stopOpacity={0.4}/>
                              <stop offset="95%" stopColor="#ffffff" stopOpacity={0.01}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.1)" />
                          <XAxis 
                            dataKey="day" 
                            fontSize={9} 
                            fontWeight="bold" 
                            tickLine={false} 
                            stroke="rgba(255,255,255,0.6)"
                          />
                          <YAxis 
                            fontSize={9} 
                            fontWeight="bold" 
                            tickLine={false} 
                            axisLine={false} 
                            stroke="rgba(255,255,255,0.6)"
                            tickFormatter={(v) => `${(v / 1000000).toFixed(0)} Jt`}
                          />
                          <Tooltip content={<CustomTooltipDaily />} />
                          <ReferenceLine 
                            y={averageDailyPayment} 
                            stroke="rgba(255,255,255,0.5)" 
                            strokeWidth={1.5}
                            strokeDasharray="4 4" 
                          />
                          <Area 
                            type="monotone" 
                            dataKey="amount" 
                            stroke="#ffffff" 
                            strokeWidth={2.5} 
                            fillOpacity={1} 
                            fill="url(#colorPaymentsInline)" 
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graphic 2: Accumulated payment per unit */}
                  <div className="bg-white/10 backdrop-blur-md p-6 rounded-[28px] border border-white/15 shadow-xl text-white">
                    <div className="flex justify-between items-start pb-4 border-b border-white/10 mb-4">
                      <div>
                        <h3 className="font-extrabold text-xs tracking-wider uppercase text-white flex items-center gap-1.5 font-sans">
                          <Layers className="w-4 h-4 text-[#F7941D]" />
                          Pembayaran di Setiap Unit Bulan {monthsList.find(m => m.value === selectedMonth)?.name}
                        </h3>
                        <p className="text-[10px] text-blue-100 font-sans mt-0.5">Komparasi total setoran bulan ini ({monthsList.find(m => m.value === selectedMonth)?.name} 2026)</p>
                      </div>
                      <span className="bg-white/10 text-white border border-white/20 text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
                        Rank MTD
                      </span>
                    </div>

                    <div className="h-[260px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={unitPaymentsData} margin={{ top: 10, right: 10, left: -5, bottom: 25 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.1)" />
                          <XAxis 
                            dataKey="shortName" 
                            fontSize={8} 
                            fontWeight="bold" 
                            tickLine={false} 
                            stroke="rgba(255,255,255,0.6)"
                            angle={-30} 
                            textAnchor="end"
                          />
                          <YAxis 
                            fontSize={9} 
                            fontWeight="bold" 
                            tickLine={false} 
                            axisLine={false} 
                            stroke="rgba(255,255,255,0.6)"
                            tickFormatter={(v) => `${(v / 1000000).toFixed(0)} Jt`}
                          />
                          <Tooltip content={<CustomTooltipUnit />} />
                          <Bar dataKey="paymentsNum" radius={[3, 3, 0, 0]}>
                            {unitPaymentsData.map((entry, index) => (
                              <Cell 
                                key={`cell-${index}`} 
                                className="transition-colors duration-200"
                                fill={index < 3 ? "#ffffff" : "rgba(255, 255, 255, 0.5)"} 
                                fillOpacity={0.9}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  
                </div>
              </div>

        </motion.div>
      </div>
    );
  }

  // 2. Return the regular application view (with full page frames) when not on landing
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col antialiased font-sans">
      {/* BRAND HEADER WITH EXTRA HOME NAVIGATION CONTROLS */}
      <header className="bg-[#00529C] px-6 py-4 flex flex-col md:flex-row justify-between items-center shadow-md border-b-2 border-[#F7941D] gap-4">
        <div className="flex items-center space-x-3 w-full md:w-auto">
          <div className="bg-white p-1 rounded shadow-sm cursor-pointer" onClick={() => setCurrentView('landing')}>
            <div className="w-8 h-8 flex items-center justify-center font-extrabold text-[#00529C] text-xl">B</div>
          </div>
          <div>
            <h1 className="text-white font-extrabold text-base md:text-lg leading-none uppercase tracking-wide flex items-center gap-2">
              <span>Dashboard Monitoring Field collection</span>
            </h1>
            <p className="text-blue-100 text-[10px] uppercase tracking-widest mt-0.5 font-medium">Kantor Cabang Purwakarta • Divisi Penagihan</p>
          </div>
        </div>
        
        {/* NAV CONTROLS FOR SEAMLESS VIEW TOGGLING */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-start md:justify-end">
          <button 
            onClick={() => {
              setCurrentView('landing');
              setShowInlineAnalytics(false);
            }} 
            className={`px-3 py-1.5 rounded-lg border text-white font-bold text-[10px] uppercase transition-all tracking-wider flex items-center gap-1.5 cursor-pointer ${
              currentView === 'landing' && !showInlineAnalytics ? 'bg-[#F7941D] border-[#F7941D]' : 'bg-white/10 border-white/20 hover:bg-white/15'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            Beranda
          </button>
          
          <button 
            onClick={() => {
              setCurrentView('landing');
              setShowInlineAnalytics(true);
            }} 
            className={`px-3 py-1.5 rounded-lg border text-white font-bold text-[10px] uppercase transition-all tracking-wider flex items-center gap-1.5 cursor-pointer ${
              currentView === 'landing' && showInlineAnalytics ? 'bg-indigo-600 border-indigo-500' : 'bg-white/10 border-white/20 hover:bg-white/15'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Analitik Grafik
          </button>
          
          <button 
            onClick={() => {
              setCurrentView('workspace-menu');
            }} 
            className={`px-3.5 py-1.5 rounded-lg text-white font-extrabold text-[10px] uppercase transition-all tracking-wider flex items-center gap-1.5 cursor-pointer ${
              ['workspace-menu', 'pipeline-lw325', 'unit-visits', 'ranking-fc', 'rka-target'].includes(currentView) ? 'bg-[#F7941D] hover:bg-orange-600' : 'bg-[#003B73]/60 border border-white/10 hover:bg-[#003B73]'
            }`}
          >
            Menu Kerja FC
          </button>

          <button 
            onClick={() => {
              setCurrentView('unit-list');
            }} 
            className={`px-3.5 py-1.5 rounded-lg text-white font-extrabold text-[10px] uppercase transition-all tracking-wider flex items-center gap-1.5 cursor-pointer ${
              currentView === 'unit-list' ? 'bg-[#F7941D] hover:bg-orange-600' : 'bg-[#003B73]/60 border border-white/10 hover:bg-[#003B73]'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-[#F7941D]" />
            Daftar FC
          </button>

          <button 
            onClick={handleResetAndSeedSimulationData} 
            disabled={isSeeding}
            className={`px-3.5 py-1.5 rounded-lg text-white font-extrabold text-[10px] uppercase transition-all tracking-wider flex items-center gap-1.5 cursor-pointer bg-emerald-600 hover:bg-emerald-500 border border-emerald-500`}
          >
            <Activity className="w-3.5 h-3.5 text-white" />
            {isSeeding ? `Seeding ${seedingProgress}%` : 'Data Dummy'}
          </button>
        </div>
      </header>

      {quotaExceeded && (
        <section className="bg-amber-600 text-white px-6 py-2.5 shadow-md flex justify-center items-center flex-wrap gap-2 text-xs font-bold leading-tight select-none">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 animate-pulse flex-shrink-0" />
            <span>Batas kuota penyimpanan cloud terlampaui. Aplikasi berjalan otomatis dalam <b>Mode Penyimpanan Lokal</b> agar pencatatan dan monitoring tetap lancar!</span>
          </div>
          <button 
            onClick={() => {
              localStorage.removeItem("lw325_quota_exceeded");
              localStorage.removeItem("lw325_storage_mode");
              window.location.reload();
            }}
            className="px-2.5 py-1 bg-amber-800 hover:bg-amber-900 text-[10px] uppercase font-extrabold rounded text-white transition-all cursor-pointer whitespace-nowrap shadow-sm border border-amber-700 hover:scale-105"
          >
            Hubungkan Kembali
          </button>
        </section>
      )}

      {/* BANNER INFORMATIONAL SUB-HEADER */}
      <section className="bg-amber-50 border-b border-amber-200/55 py-2 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-amber-950">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-orange-500 flex-shrink-0 animate-pulse" />
            <span>
              <strong>Perhatian:</strong> Memonitor real-time data outstanding (OS) Daftar Hitam (DH) s.d rating Kolektibilitas 5 di {uniqueUnitNamesCount} Unit Kerja ({units.length} Petugas Field Collector) KC Purwakarta.
            </span>
          </div>
          <span className="hidden lg:inline bg-amber-200/60 font-semibold px-2 py-0.5 rounded text-[10px]">KC PURWAKARTA</span>
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">

        {/* WORKSPACE AREA (CONDITIONAL NAVIGATION BASED ON TAB VIEW SWITCH STATE) */}
        <AnimatePresence mode="wait">
          {currentView === 'dashboard' && (
            /* ================= VIEW 1: DASHBOARD VIEW (WITH GRAPHIC TREND ANALYTICS) ================= */
            <div className="flex flex-col gap-6 w-full">
              {/* Periode Analisis Selector Bar */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="space-y-1">
                  <h3 className="font-extrabold text-slate-900 text-sm tracking-wide uppercase flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#00529C] inline-block"></span>
                    Saringan Periode & Analisis Grafis
                  </h3>
                  <p className="text-slate-550 text-xs">
                    Saring performa koleksi harian serta kinerja peringkat seluruh 22 Unit Kerja berdasarkan bulan berjalan.
                  </p>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-2xl border border-slate-200 self-stretch sm:self-auto justify-between sm:justify-start">
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 px-2">Pilih Bulan:</span>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    className="bg-white text-slate-800 text-xs font-black px-4 py-2 rounded-xl border border-slate-300 focus:ring-1 focus:ring-[#00529C] focus:outline-none cursor-pointer shadow-xs min-w-[150px]"
                  >
                    {monthsList.map(m => (
                      <option key={m.value} value={m.value} className="text-slate-800">
                        {m.name} 2026
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <motion.div 
                key="dashboard-view"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.2 }}
                className="w-full"
              >
                
                {/* Graphic 1: Average payment per day in the month (Rata-rata Pembayaran per Hari) */}
                <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-slate-100 gap-2">
                    <div>
                      <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5 font-sans justify-start">
                        <TrendingDown className="w-4 h-4 text-[#00529C]" />
                        Pembayaran di Bulan {monthsList.find(m => m.value === selectedMonth)?.name}
                      </h3>
                      <p className="text-[11px] text-slate-500 font-sans mt-0.5">Analisis harian real-time pembayaran bulan {monthsList.find(m => m.value === selectedMonth)?.name} 2026</p>
                    </div>
                    <div className="bg-orange-100/60 border border-orange-200 text-orange-850 px-2.5 py-1 rounded text-[11px] font-semibold text-left font-mono">
                      Rata-rata: {formatRpShort(averageDailyPayment)}/Hari
                    </div>
                  </div>

                <div className="h-[310px] w-full pr-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dailyPaymentsTrend} margin={{ top: 10, right: 10, left: -5, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorPayments" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#00529C" stopOpacity={0.35}/>
                          <stop offset="95%" stopColor="#00529C" stopOpacity={0.01}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis 
                        dataKey="day" 
                        fontSize={9} 
                        fontWeight="bold" 
                        tickLine={false} 
                        stroke="#64748B"
                      />
                      <YAxis 
                        fontSize={9} 
                        fontWeight="bold" 
                        tickLine={false} 
                        axisLine={false} 
                        stroke="#64748B"
                        tickFormatter={(v) => `${(v / 1000000).toFixed(0)} Jt`}
                      />
                      <Tooltip content={<CustomTooltipDaily />} />
                      <ReferenceLine 
                        y={averageDailyPayment} 
                        stroke="#F7941D" 
                        strokeWidth={1.5}
                        strokeDasharray="4 4" 
                        label={{ 
                          value: `Rata-rata: ${formatRpShort(averageDailyPayment)}`, 
                          position: 'top', 
                          fill: '#CA6B02', 
                          fontSize: 10,
                          fontWeight: 'extrabold'
                        }} 
                      />
                      <Area 
                        type="monotone" 
                        dataKey="amount" 
                        stroke="#00529C" 
                        strokeWidth={2.5} 
                        fillOpacity={1} 
                        fill="url(#colorPayments)" 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 text-[10px] text-slate-400 font-sans text-center">
                  * Garis putus-putus jingga menunjukkan target rata-rata operasional harian.
                </div>
              </div>

            </motion.div>
          </div>
          )}

          {currentView === 'unit-list' && (
            /* ================= VIEW 2: 18 UNIT DIR WORKSPACE ================= */
            <motion.div 
              key="unit-list-view"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              
              {/* Header Page Controls & Custom Search Filter */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button 
                    onClick={() => {
                      setSearchQuery("");
                      setCurrentView('workspace-menu');
                    }}
                    className="inline-flex items-center space-x-2 text-xs font-bold text-[#00529C] hover:text-blue-800 transition-colors bg-white px-4 py-3 rounded-xl border border-slate-200 cursor-pointer shadow-sm uppercase tracking-wider font-sans"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke Menu Kerja FC</span>
                  </button>

                  <button 
                    onClick={() => setIsAddFCModalOpen(true)}
                    className="inline-flex items-center space-x-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all px-4 py-3 rounded-xl border border-emerald-500 cursor-pointer shadow-sm uppercase tracking-wider font-sans"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Petugas FC</span>
                  </button>
                </div>

                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari Unit atau Nama Petugas..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-slate-200 bg-white rounded-lg text-xs focus:ring-2 focus:ring-[#00529C] outline-none text-slate-700 font-semibold"
                  />
                  {searchQuery && (
                    <button 
                      onClick={() => setSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold hover:text-slate-600 focus:outline-none text-sm"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              {/* Data Table structured for 18 Units directory listing */}
              <div className="bg-white rounded-3xl shadow-sm border border-slate-205 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                        <th className="px-6 py-4 font-extrabold w-24 text-center font-sans">
                          NO
                        </th>
                        <th className="px-6 py-4 font-extrabold font-sans">
                          NAMA PETUGAS FIELD COLLECTION (FC) & KANTOR UNIT KERJA
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredUnits.length > 0 ? (
                        filteredUnits.map((unit, index) => {
                          const { code, cleanName } = getUnitDisplayInfo(unit);
                          return (
                            <tr 
                              key={unit.id} 
                              onClick={() => {
                                setFilterUnitId(unit.id);
                                setSelectedUnitId(unit.id);
                                setCurrentView('unit-visits');
                              }}
                              className="group hover:bg-slate-50 border-b border-slate-200/50 transition-colors cursor-pointer"
                            >
                              {/* Centered Index NO Column */}
                              <td className="px-6 py-5 text-center text-sm font-bold text-[#00529C] font-sans w-24 bg-slate-50/50">
                                {index + 1}
                              </td>
                              
                              {/* Unit Info structured visually */}
                              <td className="px-6 py-4 flex items-center justify-between">
                                <div className="flex items-center space-x-4">
                                  <div className="bg-gradient-to-tr from-[#003B73]/10 to-[#00529C]/10 p-2.5 rounded-full border border-slate-200/40 flex items-center justify-center group-hover:from-[#00529C] group-hover:to-[#4A90E2] transition-all w-12 h-12">
                                    <User className="text-[#00529C] group-hover:text-white w-5 h-5 transition-colors" />
                                  </div>
                                  
                                  <div className="flex flex-col">
                                    <span className="font-extrabold text-slate-900 group-hover:text-[#00529C] text-sm md:text-base tracking-wide uppercase leading-tight transition-colors">
                                      {unit.fcName}
                                    </span>
                                    
                                    <span className="text-xs text-slate-550 font-sans mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-bold uppercase text-[9px] tracking-wider border border-slate-200">
                                        Unit: {cleanName} ({code})
                                      </span>
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center space-x-3">
                                  <div className="flex items-center space-x-2 text-xs text-slate-400 group-hover:text-[#00529C] transition-colors pr-2 uppercase font-black tracking-wider">
                                    <span>Lihat Riwayat Kunjungan</span>
                                    <ChevronRight className="w-4 h-4 text-[#F7941D]" />
                                  </div>

                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeactivatingFC(unit);
                                    }}
                                    className="p-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-105 rounded-xl transition-colors shadow-xs"
                                    title="Hapus Petugas FC"
                                  >
                                    <X className="w-4 h-4 font-black" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={2} className="px-6 py-12 text-center text-slate-400 text-sm">
                            <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2 animate-bounce" />
                            <span>Tidak menemukan unit kerja atau FC yang cocok dengan kata pencarian.</span>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </motion.div>
          )}

          {currentView === 'pipeline-lw325' && (
            <PipelineWorkspace
              onBackToMenu={() => setCurrentView('workspace-menu')}
              formatRupiah={formatRupiah}
              units={units}
              visits={visits}
              setVisits={setVisits}
            />
          )}

          {currentView === 'unit-visits' && (
            <UnifiedVisitsWorkspace
              units={units}
              setUnits={setUnits}
              visits={visits}
              setVisits={setVisits}
              filterUnitId={filterUnitId}
              setFilterUnitId={setFilterUnitId}
              formUnitId={formUnitId}
              setFormUnitId={setFormUnitId}
              formSetorPokok={formSetorPokok}
              setFormSetorPokok={setFormSetorPokok}
              getUnitDisplayInfo={getUnitDisplayInfo}
              formatRupiah={formatRupiah}
              setCurrentView={setCurrentView}
            />
          )}

          {currentView === 'workspace-menu' && (
            <WorkspaceMenu
              onSelectView={(selected) => setCurrentView(selected)}
              onBackToLanding={() => setCurrentView('landing')}
            />
          )}

          {currentView === 'ranking-fc' && (
            <RankingFCWorkspace
              units={units}
              onBackToMenu={() => setCurrentView('workspace-menu')}
              formatRupiah={formatRupiah}
            />
          )}

          {currentView === 'rka-target' && (
            <RKATargetWorkspace
              units={units}
              visits={visits}
              onBackToMenu={() => setCurrentView('workspace-menu')}
              formatRupiah={formatRupiah}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              monthsList={monthsList}
              getUnitDisplayInfo={getUnitDisplayInfo}
            />
          )}

          {false && (
            /* ================= VIEW 3: DEDICATED VISITS MANAGEMENT PAGE (USER'S EXPLICIT NEW VIEW REQUEST) ================= */
            <motion.div
              key="unit-visits-view"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Floating Success Alert Toast */}
              <AnimatePresence>
                {showSuccessToast && (
                  <motion.div 
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="p-4 bg-emerald-50 border-l-4 border-[#10b981] rounded-r-xl shadow-md text-emerald-950 text-xs flex items-center justify-between gap-3 font-sans"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-[#059669] flex-shrink-0" />
                      <div>
                        <strong className="font-extrabold text-emerald-900 block">Kunjungan Baru Berhasil Disimpan!</strong>
                        <p className="text-[11px] text-emerald-700 font-medium">Data debitur dilaporkan, riwayat kunjungan didaftarkan, dan counter performa FC unit diperbarui secara real-time.</p>
                      </div>
                    </div>
                    <button onClick={() => setShowSuccessToast(false)} className="text-emerald-500 hover:text-emerald-800 text-lg font-bold px-1.5 focus:outline-none">
                      ×
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Sub-Header back triggers */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button 
                    onClick={() => {
                      setCurrentView('unit-list');
                      setFormError("");
                    }}
                    className="inline-flex items-center space-x-2 text-xs font-bold text-[#00529C] hover:text-blue-800 transition-colors bg-white px-3.5 py-2.5 rounded-xl border border-slate-205 cursor-pointer shadow-sm"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke Daftar Unit</span>
                  </button>

                  <button 
                    onClick={() => {
                      setCurrentView('dashboard');
                      setFormError("");
                    }}
                    className="inline-flex items-center space-x-2 text-xs font-bold text-slate-550 hover:text-slate-850 transition-colors bg-white px-3.5 py-2.5 rounded-xl border border-slate-205 cursor-pointer shadow-sm"
                  >
                    <Home className="w-4 h-4" />
                    <span>Dashboard Utama</span>
                  </button>
                </div>

                <div className="flex items-center space-x-2 text-[10px] font-extrabold uppercase bg-emerald-50 text-emerald-600 border border-emerald-120 px-3 py-1 rounded-full">
                  <span className="h-2 w-2 rounded-full bg-[#10b981] animate-ping"></span>
                  <span>Sesi Penjadwalan FC Aktif</span>
                </div>
              </div>

              {/* CORPORATE DESIGN BANNER PROFILE CARD */}
              <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="p-6 md:p-8 bg-gradient-to-r from-[#00529C] to-[#08427a] text-white flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 border-b-4 border-[#F7941D]">
                  <div className="flex items-start md:items-center space-x-4">
                    <div className="p-4 bg-white/10 rounded-2xl flex-shrink-0 flex items-center justify-center">
                      <Building2 className="w-8 h-8 text-white animate-pulse" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] bg-[#F7941D] font-extrabold px-2 py-0.5 rounded text-white font-mono uppercase tracking-wider">
                          Kode Unit: {getUnitDisplayInfo(selectedUnit).code}
                        </span>
                        <span className="text-xs text-blue-100 font-semibold tracking-wide">KC Purwakarta • Divisi Penagihan</span>
                      </div>
                      <h2 className="font-black text-xl sm:text-2xl tracking-tight uppercase mt-2 font-sans">
                        {getUnitDisplayInfo(selectedUnit).cleanName}
                      </h2>
                    </div>
                  </div>

                  {/* Right side: FC Officer Details Card layout */}
                  <div className="w-full lg:w-auto bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row justify-between sm:items-center gap-6">
                    <div className="flex items-center space-x-3 text-xs">
                      <div className="w-10 h-10 rounded-xl bg-orange-500/20 text-[#F7941D] flex items-center justify-center font-bold text-sm tracking-tighter">
                        FC
                      </div>
                      <div>
                        <p className="text-[9px] text-blue-200 uppercase tracking-widest font-black">Petugas Penagih (FC)</p>
                        <p className="font-extrabold text-white text-sm mt-0.5">{selectedUnit.fcName}</p>
                        <p className="text-[10px] text-slate-350 mt-1 font-medium italic">
                          Petugas Aktif Wilayah Purwakarta
                        </p>
                      </div>
                    </div>
                    
                    <div className="border-t sm:border-t-0 sm:border-l border-white/10 pt-2.5 sm:pt-0 sm:pl-5 flex flex-col justify-start align-left sm:align-right">
                      <span className="text-[9px] text-blue-200 uppercase tracking-widest font-black">Status Lapangan</span>
                      <span className="text-emerald-400 font-extrabold text-[11px] uppercase flex items-center gap-1.5 mt-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#10b981] animate-pulse"></span>
                        On Duty Terupdate
                      </span>
                    </div>
                  </div>
                </div>

                {/* Performance stats summary bar */}
                <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 md:py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 text-xs">
                  <div className="flex items-center space-x-3 border-r border-slate-200/50 last:border-0 pr-2">
                    <div className="p-2 rounded-xl bg-blue-50 text-[#00529C]">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase tracking-widest font-bold font-sans">Outstanding Unit</p>
                      <p className="font-black text-slate-800 font-mono text-sm mt-0.5">{formatRupiah(selectedUnit.totalOS)}</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 border-r border-slate-200/50 last:border-0 pr-2">
                    <div className="p-2 rounded-xl bg-emerald-50 text-[#059669]">
                      <DollarSign className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase tracking-widest font-bold font-sans">Setoran Bulan Ini (MTD)</p>
                      <p className="font-black text-[#059669] font-mono text-sm mt-0.5">{formatRupiah(selectedUnit.cumulativePayments)}</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 border-r border-slate-200/50 last:border-0 pr-2">
                    <div className="p-2 rounded-xl bg-violet-50 text-[#8b5cf6]">
                      <CheckCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase tracking-widest font-bold font-sans">Kunjungan Bulan Ini MTD</p>
                      <p className="font-black text-slate-800 font-mono text-sm mt-0.5">{selectedUnit.cumulativeVisits} Kali</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 last:border-0">
                    <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase tracking-widest font-bold font-sans">Target Hari Ini</p>
                      <p className="font-black text-slate-800 font-mono text-sm mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>{selectedUnit.todayVisits} Kunjungan</span>
                        {selectedUnit.todayVisits > 0 && (
                          <span className="bg-purple-100 text-purple-800 text-[8.5px] px-1 rounded font-bold uppercase animate-pulse">Updated</span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Sub-tab pills within detail page */}
                <div className="bg-white border-b border-slate-200 px-6 py-1 flex space-x-4">
                  <button 
                    onClick={() => setActiveUnitSubTab('visits-list')}
                    className={`px-3 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                      activeUnitSubTab === 'visits-list'
                        ? "border-[#00529C] text-[#00529C]"
                        : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    Riwayat Kunjungan FC ({visits[selectedUnit.id]?.length || 0})
                  </button>
                  <button 
                    onClick={() => setActiveUnitSubTab('debtors-list')}
                    className={`px-3 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                      activeUnitSubTab === 'debtors-list'
                        ? "border-[#00529C] text-[#00529C]"
                        : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    Daftar Debitur Daftar Hitam ({selectedUnit.debtors.length})
                  </button>
                </div>
              </div>

              {/* Sub-tab content block rendering */}
              {activeUnitSubTab === 'visits-list' ? (
                /* ================= SUB-TAB 1: VISITS HISTORY GRID + FORM (SIDE-BY-SIDE) ================= */
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                  
                  {/* Left Column: Registered Visits logs list */}
                  <div className="lg:col-span-2 space-y-4">
                    <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm p-6">
                      <div className="flex justify-between items-center pb-4 mb-4 border-b border-slate-100 flex-wrap gap-2">
                        <div className="flex items-center space-x-2">
                          <Activity className="w-5 h-5 text-[#00529C]" />
                          <div>
                            <h3 className="font-extrabold text-slate-900 text-sm tracking-wide font-sans leading-none">LOGGER DETAIL KUNJUNGAN</h3>
                            <p className="text-[10.5px] text-slate-400 font-sans mt-1">Daftar laporan visitasi harian yang dijalankan oleh petugas Field Collector</p>
                          </div>
                        </div>
                        <span className="bg-slate-100 font-mono px-2 py-0.5 rounded text-[10px] font-bold text-slate-500">
                          TOTAL REGISTER: {visits[selectedUnit.id]?.length || 0}
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse font-sans">
                          <thead>
                            <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-550 uppercase tracking-widest text-[9px] font-bold">
                              <th className="py-3 px-3">Tgl Visit</th>
                              <th className="py-3 px-3">Nama Nasabah & No. Rekening</th>
                              <th className="py-3 px-3">Outstanding (OS) & Pipeline</th>
                              <th className="py-3 px-3">Alamat Rumah / Tempat Usaha</th>
                              <th className="py-3 px-3">Keterangan / Tindak Lanjut</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {(visits[selectedUnit.id] && visits[selectedUnit.id].length > 0) ? (
                              visits[selectedUnit.id].map((visit) => (
                                <tr key={visit.id} className="hover:bg-slate-50/60 transition-colors duration-200">
                                  {/* Date Column */}
                                  <td className="py-4 px-3 font-mono font-bold text-[#8b5cf6] whitespace-nowrap align-top">
                                    {visit.visitDate}
                                  </td>
                                  
                                  {/* Customer Name and Norek */}
                                  <td className="py-4 px-3 align-top min-w-[140px]">
                                    <span className="font-extrabold text-slate-900 block leading-tight text-[12.5px]">{visit.customerName}</span>
                                    <span className="text-[9.5px] text-slate-450 font-mono mt-1 block">Norek: {visit.accountNumber}</span>
                                  </td>
                                  
                                  {/* OS Money Amount & Pipeline style */}
                                  <td className="py-4 px-3 align-top whitespace-nowrap">
                                    <span className="font-extrabold text-slate-850 font-mono text-[12px] block">{formatRupiah(visit.outstanding)}</span>
                                    <span className="inline-block mt-1 px-1.5 py-0.2 bg-teal-50 border border-teal-150 text-teal-850 text-[8.5px] font-bold uppercase rounded font-sans">
                                      {visit.pipelineType}
                                    </span>
                                  </td>
                                  
                                  {/* Address */}
                                  <td className="py-4 px-3 text-slate-500 max-w-xs break-words align-top text-[11px] leading-relaxed">
                                    <div className="flex items-start gap-1">
                                      <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 flex-shrink-0" />
                                      <span>{visit.address}</span>
                                    </div>
                                  </td>
                                  
                                  {/* Remarks Description */}
                                  <td className="py-4 px-3 text-slate-700 font-medium max-w-[200px] break-words align-top text-[11.5px] leading-relaxed">
                                    {visit.remarks}
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={5} className="py-16 text-center text-slate-450">
                                  <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2 animate-bounce" />
                                  <p className="font-bold text-slate-700">Database Log Masih Kosong</p>
                                  <p className="text-[11px] text-slate-400 mt-1 max-w-sm mx-auto">Silakan daftarkan ad-hoc visit penagihan baru menggunakan form pendaftaran di samping kanan.</p>
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Add Visit interactively form panel */}
                  <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm p-6 sticky top-6">
                    <div className="flex items-center gap-2 pb-3 mb-5 border-b border-slate-100 flex-wrap">
                      <span className="bg-orange-500 text-white font-black px-2 py-0.5 rounded text-[10px] uppercase font-mono tracking-wider">
                        REGISTRASI
                      </span>
                      <div>
                        <h3 className="font-extrabold text-slate-900 text-xs tracking-wider uppercase font-sans">TAMBAH KUNJUNGAN BARU</h3>
                        <p className="text-[10px] text-slate-400 mt-0.5">Entri data kunjungan harian lapangan</p>
                      </div>
                    </div>

                    <form onSubmit={handleAddVisit} className="space-y-4 text-xs font-sans">
                      {formError && (
                        <div className="p-3 bg-red-50 border-l-2 border-red-500 rounded text-red-850 font-black text-[11px]">
                          {formError}
                        </div>
                      )}

                      {/* Date selection default is today */}
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                          Tanggal Kunjungan <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input 
                            type="date"
                            value={formDate}
                            onChange={(e) => setFormDate(e.target.value)}
                            className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-205 rounded-xl text-slate-750 font-mono font-bold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none"
                            required
                          />
                        </div>
                      </div>

                      {/* Customer name */}
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                          Nama Nasabah / Debitur <span className="text-red-500">*</span>
                        </label>
                        <input 
                          type="text"
                          placeholder="Masukkan nama lengkap debitur..."
                          value={formName}
                          onChange={(e) => setFormName(e.target.value)}
                          className="w-full px-3 py-2.5 bg-slate-50/50 border border-slate-205 rounded-xl text-slate-750 font-semibold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none"
                          required
                        />
                      </div>

                      {/* Account Number */}
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                          Nomor Rekening Nasabah
                        </label>
                        <input 
                          type="text"
                          placeholder="Contoh: 3290-01-029481-53-4"
                          value={formAccount}
                          onChange={(e) => setFormAccount(e.target.value)}
                          className="w-full px-3 py-2.5 bg-slate-50/50 border border-slate-205 rounded-xl text-slate-750 font-mono font-bold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none"
                        />
                      </div>

                      {/* Outstanding OS Input value digits in Rp */}
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                          Outstanding Nominal Rupiah (OS) <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-450">
                            Rp
                          </span>
                          <input 
                            type="number"
                            placeholder="Contoh: 45000000"
                            value={formOutstanding}
                            onChange={(e) => setFormOutstanding(e.target.value)}
                            className="w-full pl-9 pr-3 py-2.5 bg-slate-50/50 border border-slate-205 rounded-xl text-slate-750 font-mono font-bold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none"
                            required
                          />
                        </div>
                        {formOutstanding && !isNaN(parseFloat(formOutstanding)) && (
                          <p className="mt-1 text-[10px] text-emerald-600 font-extrabold">
                            Format Preview: {formatRupiah(parseFloat(formOutstanding))}
                          </p>
                        )}
                      </div>

                      {/* Setor Pokok + Alih Tagih Input */}
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                          Nominal Setor Pokok + Alih Tagih (Rp) <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-450">
                            Rp
                          </span>
                          <input 
                            type="number"
                            placeholder="Contoh: 1500000 (Isi 0 jika tidak ada)"
                            value={formSetorPokok}
                            onChange={(e) => setFormSetorPokok(e.target.value)}
                            className="w-full pl-9 pr-3 py-2.5 bg-slate-50/50 border border-slate-205 rounded-xl text-slate-750 font-mono font-bold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none"
                            required
                          />
                        </div>
                        {formSetorPokok && !isNaN(parseFloat(formSetorPokok)) && (
                          <p className="mt-1 text-[10px] text-emerald-600 font-extrabold">
                            Format Pokok + AT: {formatRupiah(parseFloat(formSetorPokok))}
                          </p>
                        )}
                      </div>

                      {/* Bunga (Opsional) Input */}
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase text-slate-550 mb-1.5 tracking-wider">
                          Nominal Bunga (Rp) <span className="text-slate-400">• Opsional</span>
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-450 text-slate-400">
                            Rp
                          </span>
                          <input 
                            type="number"
                            placeholder="Masukkan nominal bunga jika ada..."
                            value={formBunga}
                            onChange={(e) => setFormBunga(e.target.value)}
                            className="w-full pl-9 pr-3 py-2.5 bg-slate-50/50 border border-slate-205 rounded-xl text-slate-750 font-mono font-bold focus:bg-white focus:ring-2 focus:ring-[#00529C] outline-none"
                          />
                        </div>
                        {formBunga && !isNaN(parseFloat(formBunga)) && (
                          <p className="mt-1 text-[10px] text-blue-600 font-extrabold">
                            Format Bunga: {formatRupiah(parseFloat(formBunga))}
                          </p>
                        )}
                      </div>

                      {/* Pipeline selection */}
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                          Jenis Pipeline Kredit <span className="text-red-500">*</span>
                        </label>
                        <select 
                          value={formPipeline}
                          onChange={(e) => setFormPipeline(e.target.value)}
                          className="w-full px-3 py-2.5 bg-white border border-slate-205 rounded-xl text-slate-750 font-bold focus:ring-2 focus:ring-[#00529C] outline-none"
                        >
                          <option value="Kupedes">Kupedes</option>
                          <option value="KUR Mikro">KUR Mikro</option>
                          <option value="Briguna">Briguna</option>
                          <option value="PNM Mekaar">PNM Mekaar</option>
                          <option value="Kredit Umum">Kredit Umum</option>
                          <option value="Lainnya">Lainnya / Adhoc</option>
                        </select>
                      </div>

                      {/* Address */}
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                          Alamat Rumah / Tempat Usaha <span className="text-red-500">*</span>
                        </label>
                        <textarea 
                          placeholder="Alamat lengkap nasabah..."
                          value={formAddress}
                          onChange={(e) => setFormAddress(e.target.value)}
                          rows={2}
                          className="w-full px-3 py-2 border border-slate-205 rounded-xl text-slate-700 font-medium focus:ring-2 focus:ring-[#00529C] outline-none"
                          required
                        />
                      </div>

                      {/* Keterangan */}
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5 tracking-wider">
                          Keterangan / Hasil Kunjungan <span className="text-red-500">*</span>
                        </label>
                        <textarea 
                          placeholder="Komitmen janji bayar nasabah, alasan belum bayar, hasil follow up, dll..."
                          value={formRemarks}
                          onChange={(e) => setFormRemarks(e.target.value)}
                          rows={3}
                          className="w-full px-3 py-2 border border-slate-205 rounded-xl text-slate-700 font-medium focus:ring-2 focus:ring-[#00529C] outline-none"
                          required
                        />
                      </div>

                      {/* Submit */}
                      <button
                        type="submit"
                        className="w-full inline-flex items-center justify-center space-x-2 bg-[#F7941D] hover:bg-orange-600 active:scale-95 transition-all text-white font-black uppercase py-3 px-4 rounded-xl shadow-lg shadow-orange-500/10 cursor-pointer text-xs tracking-wider font-sans"
                      >
                        <Plus className="w-4.5 h-4.5" />
                        <span>Simpan Data Kunjungan</span>
                      </button>
                    </form>
                  </div>
                </div>
              ) : (
                /* ================= SUB-TAB 2: BLACK-LISTED ACTIVE DEBTORS ================= */
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-5 h-5 text-[#00529C]" />
                      <div>
                        <h3 className="font-extrabold text-slate-900 text-sm tracking-wide font-sans">DAFTAR HITAM DEBITUR AKTIF</h3>
                        <p className="text-[10.5px] text-slate-400 mt-0.5">Daftar debitur dengan peringkat tunggakan tertinggi (Kolektibilitas Rating 4-5)</p>
                      </div>
                    </div>
                    
                    <button
                      onClick={() => {
                        const printText = `
======= LAPORAN DEBITUR DAFTAR HITAM (DH) =======
UNIT KERJA : ${getUnitDisplayInfo(selectedUnit).cleanName}
KODE UNIT  : ${getUnitDisplayInfo(selectedUnit).code}
FC OFFICER : ${selectedUnit.fcName}
TOTAL OS   : ${formatRupiah(selectedUnit.totalOS)}
-----------------------------------------------
DEBITUR AKTIF:
${selectedUnit.debtors.map((d, index) => `${index+1}. ${d.name} | OS: ${formatRupiah(d.outstanding)} | Tunggakan: ${d.daysOverdue} Hari | Status: ${d.lastVisitStatus}`).join('\n')}
===============================================
PT. Bank Rakyat Indonesia (Persero) Tbk.
Kantor Cabang Purwakarta
                        `;
                        alert(printText);
                      }}
                      className="inline-flex items-center space-x-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-[10px] px-3.5 py-2 rounded-xl shadow cursor-pointer uppercase tracking-wider"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Cetak Daftar Debitur</span>
                    </button>
                  </div>

                  <div className="border border-slate-150 rounded-2xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-550 uppercase tracking-wider text-[9px] font-bold">
                          <th className="py-3 px-4">Nama Debitur</th>
                          <th className="py-3 px-4">Outstanding (OS)</th>
                          <th className="py-3 px-4 text-center">Tunggakan (Hari)</th>
                          <th className="py-3 px-4 text-center">Status Terakhir</th>
                          <th className="py-3 px-4">Alamat Rumah / Usaha</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-150 text-slate-700">
                        {selectedUnit.debtors.length > 0 ? (
                           selectedUnit.debtors.map((debtor) => (
                             <tr key={debtor.id} className="hover:bg-slate-50/50">
                               <td className="py-3.5 px-4">
                                 <span className="font-extrabold text-slate-900 text-sm block">{debtor.name}</span>
                                 <span className="text-[9.5px] text-slate-400 font-mono">ID: {debtor.id}</span>
                               </td>
                               <td className="py-3.5 px-4 font-mono font-bold text-slate-850 text-xs">
                                 {formatRupiah(debtor.outstanding)}
                               </td>
                               <td className="py-3.5 px-4 text-center">
                                 <span className={`inline-block font-extrabold font-mono text-[10px] px-2 py-0.5 rounded border ${
                                   debtor.daysOverdue >= 180 
                                     ? 'bg-red-50 text-red-650 border-red-150' 
                                     : 'bg-orange-50 text-orange-650 border-orange-120'
                                 }`}>
                                   {debtor.daysOverdue} Hari
                                 </span>
                               </td>
                               <td className="py-3.5 px-4 text-center">
                                 <span className={`inline-block font-extrabold text-[9px] px-2.5 py-0.5 rounded uppercase ${
                                   debtor.lastVisitStatus === 'Selesai' 
                                     ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                     : debtor.lastVisitStatus === 'Janji Bayar' 
                                     ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                     : debtor.lastVisitStatus === 'Menolak Bayar' 
                                     ? 'bg-red-100 text-red-800 border border-red-200'
                                     : 'bg-slate-100 text-slate-700'
                                 }`}>
                                   {debtor.lastVisitStatus}
                                 </span>
                               </td>
                               <td className="py-3.5 px-4 text-slate-500 max-w-xs truncate" title={debtor.address}>
                                 {debtor.address}
                               </td>
                             </tr>
                           ))
                         ) : (
                           <tr>
                             <td colSpan={5} className="py-8 text-center text-slate-400">Tidak ada debitur hitam aktif terdaftar.</td>
                           </tr>
                         )}
                       </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

      </main>

      {/* FOOTER BAR */}
      <footer className="bg-slate-800 text-slate-400 px-6 py-4 text-[10px] mt-12 flex flex-col sm:flex-row justify-between items-center border-t border-slate-705 gap-2 font-sans uppercase font-bold tracking-wider">
        <span>Monitoring Field Collection Bank BRI KC Purwakarta</span>
        <span>v1.0.5 • © 2026 BRI PURWAKARTA</span>
      </footer>



      {/* 🟢 MODAL: TAMBAH PETUGAS FC BARU */}
      <AnimatePresence>
        {isAddFCModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full overflow-hidden"
            >
              {/* Header */}
              <div className="bg-[#00529C] text-white px-6 py-5 flex justify-between items-center">
                <div>
                  <h3 className="font-extrabold text-base tracking-wide uppercase">Tambah Petugas FC</h3>
                  <p className="text-[10px] text-white/70 uppercase font-bold tracking-wider">Kantor Cabang Purwakarta</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddFCModalOpen(false)}
                  className="p-1.5 hover:bg-white/10 rounded-xl transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Form Content */}
              <form onSubmit={handleAddFC} className="p-6 space-y-4">
                {/* FC Name */}
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1 tracking-wider">
                    Nama Lengkap Petugas <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newFCName}
                    onChange={(e) => setNewFCName(e.target.value)}
                    placeholder="Contoh: Asep Prasetyo"
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-[#00529C] font-semibold"
                  />
                </div>

                {/* Unit Name */}
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1 tracking-wider">
                    Kantor Unit Kerja <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newFCUnit}
                    onChange={(e) => setNewFCUnit(e.target.value)}
                    placeholder="Contoh: BRI Unit Purwakarta Kidul"
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-[#00529C] font-semibold"
                  />
                </div>

                {/* Code Unit Form Group */}
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1 tracking-wider">
                    Kode Unit <span className="text-xs text-slate-400 font-normal">(4 Digit)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={newFCCode}
                    onChange={(e) => setNewFCCode(e.target.value)}
                    placeholder="Contoh: 3022"
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-[#00529C] font-mono font-bold"
                  />
                </div>

                {/* Buttons */}
                <div className="flex space-x-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsAddFCModalOpen(false)}
                    className="flex-1 py-3 text-xs font-bold text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-xl transition uppercase tracking-wider cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition shadow uppercase tracking-wider cursor-pointer"
                  >
                    Simpan Petugas
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 🔴 MODAL: CONFIRM HAPUS PETUGAS FC */}
      <AnimatePresence>
        {deactivatingFC && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-md w-full overflow-hidden"
            >
              {/* Header */}
              <div className="bg-rose-600 text-white px-6 py-5 flex justify-between items-center">
                <div className="flex items-center space-x-2">
                  <AlertTriangle className="w-5 h-5 animate-bounce" />
                  <div>
                    <h3 className="font-extrabold text-base tracking-wide uppercase">Hapus Petugas FC</h3>
                    <p className="text-[10px] text-white/70 uppercase font-bold tracking-wider">Konfirmasi Penghapusan</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeactivatingFC(null)}
                  className="p-1.5 hover:bg-white/10 rounded-xl transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Content */}
              <div className="p-6 space-y-4">
                <div className="bg-rose-50 text-rose-850 p-4 rounded-2xl border border-rose-100 text-xs leading-relaxed space-y-2">
                  <p className="font-bold">
                    Apakah Anda yakin ingin menonaktifkan & menghapus petugas FC berikut dari sistem aktif?
                  </p>
                  <ul className="list-disc pl-4 font-semibold mt-1">
                    <li>Nama: <span className="font-black text-rose-900">{deactivatingFC.fcName}</span></li>
                    <li>Unit Kerja: <span className="font-black text-rose-900">{getUnitDisplayInfo(deactivatingFC).cleanName}</span></li>
                    <li>Nomor Unit: <span className="font-black text-rose-900">{getUnitDisplayInfo(deactivatingFC).code}</span></li>
                  </ul>
                  <p className="text-[10px] text-rose-650 mt-2 font-bold uppercase tracking-wider">
                    * Catatan: Data kunjungan yang telah dilakukan oleh petugas ini akan TETAP tersimpan aman di database dan tetap dapat diekspor.
                  </p>
                </div>

                {/* Actions */}
                <div className="flex space-x-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setDeactivatingFC(null)}
                    className="flex-1 py-3 text-xs font-bold text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-xl transition uppercase tracking-wider cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleDeactivateFC}
                    className="flex-1 py-3 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition shadow uppercase tracking-wider cursor-pointer"
                  >
                    Ya, Hapus Petugas
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
