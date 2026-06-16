export interface Debtor {
  id: string;
  name: string;
  outstanding: number;
  daysOverdue: number;
  lastVisitStatus: 'Janji Bayar' | 'Belum Ditemui' | 'Menolak Bayar' | 'Selesai' | 'Belum Dikunjungi';
  lastVisitDate: string;
  address: string;
}

export interface UnitFC {
  id: string;
  name: string;
  fcName: string;
  fcPhone: string;
  totalOS: number; // Outstanding in Rupiah
  cumulativePayments: number; // Total payments till today in Rupiah
  cumulativeVisits: number; // Total visits till today
  todayPayments: number; // Payments collected today in Rupiah
  todayVisits: number; // Visits made today
  debtors: Debtor[];
}

export const UNIT_CODES: Record<string, string> = {
  "unit-01": "4348", // Babakancikao
  "unit-02": "4356", // Bojong
  "unit-03": "4345", // Bukit Indah
  "unit-04": "4351", // Campaka
  "unit-05": "4352", // Campaka Sari
  "unit-06": "4351", // Cibatu
  "unit-07": "4354", // Cibatu
  "unit-08": "4355", // Darangdan
  "unit-09": "4350", // Jatiluhur
  "unit-10": "7876", // Maniis
  "unit-11": "7877", // Maniis
  "unit-12": "4359", // Pasawahan
  "unit-13": "4360", // Pasawahan
  "unit-14": "3293", // Plered
  "unit-15": "3290", // Purwakarta I
  "unit-16": "3291", // Purwakarta II
  "unit-17": "3292", // Purwakarta III
  "unit-18": "3294", // Purwakarta Selatan
  "unit-19": "4354", // Sukatani
  "unit-20": "4356", // Tegalwaru
  "unit-21": "4357", // Wanayasa
  "unit-22": "4358"  // Wanayasa
};

export const purwakartaBranchData: UnitFC[] = [
  { id: "unit-01", name: "BRI Unit Babakancikao", fcName: "Lukman Nulhakim", fcPhone: "0812-3456-8001", totalOS: 1450000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-02", name: "BRI Unit Bojong", fcName: "Ari Banjarnahor", fcPhone: "0812-3456-8002", totalOS: 1280000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-03", name: "BRI Unit Bukit Indah", fcName: "Wildan Mahbub Junaedi", fcPhone: "0812-3456-8003", totalOS: 1650000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-04", name: "BRI Unit Campaka", fcName: "Winda Sitinjak", fcPhone: "0812-3456-8004", totalOS: 1150000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-05", name: "BRI Unit Campaka Sari", fcName: "Sutria Dwi Muhamad", fcPhone: "0812-3456-8005", totalOS: 980000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-06", name: "BRI Unit Cibatu", fcName: "Nurhafid Iqbal Ghifari", fcPhone: "0812-3456-8006", totalOS: 900000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-07", name: "BRI Unit Cibatu", fcName: "Rizky Cahya Mulya", fcPhone: "0812-3456-8007", totalOS: 900000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-08", name: "BRI Unit Darangdan", fcName: "Ilham Maulana", fcPhone: "0812-3456-8008", totalOS: 1120000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-09", name: "BRI Unit Jatiluhur", fcName: "Fajrian", fcPhone: "0812-3456-8009", totalOS: 1350000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-10", name: "BRI Unit Maniis", fcName: "Fahran Januar", fcPhone: "0812-3456-8010", totalOS: 790000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-11", name: "BRI Unit Maniis", fcName: "Willy Ramadhan", fcPhone: "0812-3456-8011", totalOS: 790000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-12", name: "BRI Unit Pasawahan", fcName: "Reka Siti Fatimah", fcPhone: "0812-3456-8012", totalOS: 915000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-13", name: "BRI Unit Pasawahan", fcName: "Samsudin", fcPhone: "0812-3456-8013", totalOS: 915000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-14", name: "BRI Unit Plered", fcName: "Fajar Darussalam", fcPhone: "0812-3456-8014", totalOS: 1850000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-15", name: "BRI Unit Purwakarta I", fcName: "Moch. Hilmi Shidiq", fcPhone: "0812-3456-8015", totalOS: 1450000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-16", name: "BRI Unit Purwakarta II", fcName: "Dudi Guntara", fcPhone: "0812-3456-8016", totalOS: 1320000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-17", name: "BRI Unit Purwakarta III", fcName: "Zahwa Fahira", fcPhone: "0812-3456-8017", totalOS: 1250000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-18", name: "BRI Unit Purwakarta Selatan", fcName: "Dinda Mirtha Maharani", fcPhone: "0812-3456-8018", totalOS: 1550000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-19", name: "BRI Unit Sukatani", fcName: "Adi Putradana", fcPhone: "0812-3456-8019", totalOS: 1210000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-20", name: "BRI Unit Tegalwaru", fcName: "Moh. Fikri Fadilah", fcPhone: "0812-3456-8020", totalOS: 960000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-21", name: "BRI Unit Wanayasa", fcName: "Fauzan Ilham", fcPhone: "0812-3456-8021", totalOS: 850000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] },
  { id: "unit-22", name: "BRI Unit Wanayasa", fcName: "Reza Pratama", fcPhone: "0812-3456-8022", totalOS: 850000000, cumulativePayments: 0, cumulativeVisits: 0, todayPayments: 0, todayVisits: 0, debtors: [] }
];

export interface LW325Pipeline {
  id: string;
  namaNasabah: string;
  nomorRekening: string;
  unitKelolaan: string;
  os: number;
  alamatRumah: string;
  uploadedAt?: string;
}

export const defaultLW325Data: LW325Pipeline[] = [];
