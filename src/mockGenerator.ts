import { UnitFC, UNIT_CODES } from "./data";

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

const mockCustomerPool = [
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
  { name: "Sri Wahyuni", address: "Perum Graha Purwakarta Blok C-4, Purwakarta", pipeline: "KUR" },
  { name: "H. Maman Sulaeman", address: "Kecamatan Pasawahan, Jatiluhur", pipeline: "Kupedes" },
  { name: "Sari Devi", address: "Jl. Sudirman No. 120, Purwakarta", pipeline: "KUR" },
  { name: "Budi Santoso", address: "Kecamatan Bojong RT 02, Purwakarta", pipeline: "Kupedes" }
];

const remarksPool = {
  "Selesai": [
    "Nasabah kooperatif, melakukan setor pokok tunai.",
    "Setoran lunas bulan ini disetor langsung lewat FC.",
    "Setoran titipan diserahkan, sudah diinput ke sistem.",
    "Bayar lunas untuk tunggakan bulan berjalan.",
    "Pembayaran lancar menggunakan agen BRILink terdekat."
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

export function generateHistoricalMockVisits(units: UnitFC[]): Record<string, FCVisit[]> {
  const map: Record<string, FCVisit[]> = {};
  
  // Clean initialization
  units.forEach(u => {
    map[u.id] = [];
  });

  const months = [1, 2, 3, 4, 5, 6]; // Jan to Jun
  
  months.forEach(m => {
    const mStr = String(m).padStart(2, "0");
    units.forEach((unit, uIdx) => {
      // 5 to 7 visits per FC unit per month
      const numVisits = 5 + ((uIdx + m) % 3); 
      
      for (let i = 1; i <= numVisits; i++) {
        const d = 3 + (uIdx * 2 + i * 4) % 25;
        const dateStr = `2026-${mStr}-${String(d).padStart(2, '0')}`;
        
        const customerIdx = (uIdx * 5 + m * 3 + i * 7) % mockCustomerPool.length;
        const cust = mockCustomerPool[customerIdx];
        
        // Dynamic outstanding
        const outstanding = 12000000 + ((uIdx * m * 1500) % 6) * 7500000;
        let setorPokok = 0;
        let status: 'Selesai' | 'Janji Bayar' | 'Belum Ditemui' | 'Menolak Bayar' = "Selesai";
        
        // Create realistic distribution (60% Selesai, 25% Janji Bayar, 10% Belum Ditemui, 5% Menolak Bayar)
        const distributionVal = (uIdx * 17 + m * 9 + i * 31) % 100;
        if (distributionVal < 62) {
          status = "Selesai";
          setorPokok = 1000000 + ((uIdx * 250000 + i * 180000) % 4500000);
        } else if (distributionVal < 84) {
          status = "Janji Bayar";
        } else if (distributionVal < 94) {
          status = "Belum Ditemui";
        } else {
          status = "Menolak Bayar";
        }

        const options = remarksPool[status];
        const remark = options[(uIdx + m + i) % options.length];
        
        const vId = `sim-v-${unit.id}-${mStr}-${d}-${i}`;
        
        if (!map[unit.id]) {
          map[unit.id] = [];
        }
        
        map[unit.id].push({
          id: vId,
          customerName: cust.name + ` (${unit.fcName.split(" ")[0]})`,
          accountNumber: `32900100${mStr}${uIdx}${i}02`,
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

      // 1-2 Simulated Planned Visit
      const planDay = 10 + (uIdx % 15);
      const planId = `sim-v-${unit.id}-${mStr}-${planDay}-plan`;
      if (!map[unit.id]) {
        map[unit.id] = [];
      }
      map[unit.id].push({
        id: planId,
        customerName: `Nasabah Potensial ${unit.fcName.split(" ")[0]} #${planDay}`,
        accountNumber: "-",
        address: `Kampung Baru No. ${planDay}, Purwakarta`,
        outstanding: 28000000,
        setorPokok: 0,
        pipelineType: "Kupedes",
        remarks: "Prospek penagihan bulanan terjadwal.",
        visitDate: `2026-${mStr}-${String(planDay).padStart(2, '0')}`,
        isRencana: true,
        createdAt: Date.now()
      });
    });
  });

  return map;
}
