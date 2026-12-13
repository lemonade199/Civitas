import {
  Agency,
  AuditEvent,
  AuditEventType,
  StaffUser,
  Ticket,
  TicketPriority,
  TicketStatus,
  TriageRule,
} from "../types/civitas";
import { computeAuditHash } from "../lib/sla";

export const HERO_IMAGE = "/src/assets/images/hero_civic_architecture_1796023871300.jpg";
export const ROAD_REPAIR_IMAGE = "/src/assets/images/civic_road_repair_1796023872719.jpg";
export const STREETLIGHT_IMAGE = "/src/assets/images/civic_streetlight_pju_1796023872353.jpg";
export const WASTE_CLEANUP_IMAGE = "/src/assets/images/civic_waste_cleanup_1796023873520.jpg";

export const INITIAL_AGENCIES: Agency[] = [
  {
    id: "dishub",
    code: "DISHUB",
    name: "Dinas Perhubungan",
    shortName: "Dinas Perhubungan",
    description: "Penerangan jalan umum, lampu lalu lintas, kabel PJU, dan rambu.",
    isActive: true,
  },
  {
    id: "dpu",
    code: "DPU",
    name: "Dinas Pekerjaan Umum",
    shortName: "Dinas PU",
    description: "Jalan berlubang, jalan amblas, jembatan, dan drainase kota.",
    isActive: true,
  },
  {
    id: "dlh",
    code: "DLH",
    name: "Dinas Lingkungan Hidup",
    shortName: "DLH",
    description: "Pengangkutan sampah, pohon tumbang, TPS, dan ruang terbuka hijau.",
    isActive: true,
  },
  {
    id: "satpol",
    code: "SATPOL",
    name: "Satpol PP",
    shortName: "Satpol PP",
    description: "Penertiban trotoar, ketertiban umum, dan gangguan lingkungan.",
    isActive: true,
  },
  {
    id: "dinsos",
    code: "DINSOS",
    name: "Dinas Sosial",
    shortName: "Dinas Sosial",
    description: "Bantuan darurat warga rentan, penanganan sosial, dan posko krisis.",
    isActive: true,
  },
];

export const INITIAL_USERS: StaffUser[] = [
  {
    id: "usr-1",
    name: "Nadia Kusuma",
    email: "nadia.admin@civitas.go.id",
    role: "ADMIN",
    title: "Kepala Pengawas Sistem",
    isActive: true,
  },
  {
    id: "usr-2",
    name: "Bagas Pratama",
    email: "bagas.admin@civitas.go.id",
    role: "ADMIN",
    title: "Auditor Integritas & SLA",
    isActive: true,
  },
  {
    id: "usr-3",
    name: "Rizky Darmawan",
    email: "rizky.dishub@civitas.go.id",
    role: "OFFICER",
    agencyId: "dishub",
    title: "Koordinator Layanan PJU & ATCS",
    isActive: true,
  },
  {
    id: "usr-4",
    name: "Siti Rahmawati",
    email: "siti.dpu@civitas.go.id",
    role: "OFFICER",
    agencyId: "dpu",
    title: "Pengawas Jalan & Drainase",
    isActive: true,
  },
  {
    id: "usr-5",
    name: "Hendri Wijaya",
    email: "hendri.dlh@civitas.go.id",
    role: "OFFICER",
    agencyId: "dlh",
    title: "Kepala Seksi Kebersihan & RTH",
    isActive: true,
  },
  {
    id: "usr-6",
    name: "Dewi Lestari",
    email: "dewi.satpol@civitas.go.id",
    role: "OFFICER",
    agencyId: "satpol",
    title: "Komandan Regu Penertiban",
    isActive: true,
  },
  {
    id: "usr-7",
    name: "Arif Budiman",
    email: "arif.dinsos@civitas.go.id",
    role: "OFFICER",
    agencyId: "dinsos",
    title: "Koordinator Tanggap Sosial",
    isActive: true,
  },
  {
    id: "usr-8",
    name: "Taufik Hidayat",
    email: "taufik.dpu@civitas.go.id",
    role: "OFFICER",
    agencyId: "dpu",
    title: "Petugas Lapangan DPU",
    isActive: false,
  },
];

export const INITIAL_TRIAGE_RULES: TriageRule[] = [
  {
    id: "rule-1",
    keyword: "kabel putus",
    category: "Lalu Lintas & Penerangan",
    agencyId: "dishub",
    priority: "EMERGENCY",
    urgencyScore: 96,
    slaMinutes: 240,
    isActive: true,
  },
  {
    id: "rule-2",
    keyword: "lampu lalu lintas mati",
    category: "Lalu Lintas & Penerangan",
    agencyId: "dishub",
    priority: "EMERGENCY",
    urgencyScore: 94,
    slaMinutes: 240,
    isActive: true,
  },
  {
    id: "rule-3",
    keyword: "jalan amblas",
    category: "Jalan & Infrastruktur",
    agencyId: "dpu",
    priority: "EMERGENCY",
    urgencyScore: 95,
    slaMinutes: 240,
    isActive: true,
  },
  {
    id: "rule-4",
    keyword: "pohon tumbang",
    category: "Lingkungan & Kebersihan",
    agencyId: "dlh",
    priority: "HIGH",
    urgencyScore: 88,
    slaMinutes: 1440,
    isActive: true,
  },
  {
    id: "rule-5",
    keyword: "jalan berlubang",
    category: "Jalan & Infrastruktur",
    agencyId: "dpu",
    priority: "HIGH",
    urgencyScore: 78,
    slaMinutes: 1440,
    isActive: true,
  },
  {
    id: "rule-6",
    keyword: "drainase tersumbat",
    category: "Jalan & Infrastruktur",
    agencyId: "dpu",
    priority: "HIGH",
    urgencyScore: 82,
    slaMinutes: 1440,
    isActive: true,
  },
  {
    id: "rule-7",
    keyword: "sampah menumpuk",
    category: "Lingkungan & Kebersihan",
    agencyId: "dlh",
    priority: "MEDIUM",
    urgencyScore: 65,
    slaMinutes: 4320,
    isActive: true,
  },
  {
    id: "rule-8",
    keyword: "lampu jalan mati",
    category: "Lalu Lintas & Penerangan",
    agencyId: "dishub",
    priority: "MEDIUM",
    urgencyScore: 64,
    slaMinutes: 4320,
    isActive: true,
  },
  {
    id: "rule-9",
    keyword: "trotoar",
    category: "Ketertiban Umum",
    agencyId: "satpol",
    priority: "MEDIUM",
    urgencyScore: 58,
    slaMinutes: 4320,
    isActive: true,
  },
  {
    id: "rule-10",
    keyword: "bantuan darurat",
    category: "Layanan Sosial",
    agencyId: "dinsos",
    priority: "HIGH",
    urgencyScore: 85,
    slaMinutes: 1440,
    isActive: true,
  },
];

interface SeedTicketSpec {
  num: number;
  title: string;
  description: string;
  category: string;
  location: string;
  kelurahan: string;
  rtRw: string;
  agencyId: string;
  priority: TicketPriority;
  urgencyScore: number;
  status: TicketStatus;
  isAnonymous: boolean;
  reporterName?: string;
  reporterContact?: string;
  createdMinutesAgo: number;
  slaMinutes: number;
  firstResponseOffsetMin?: number;
  completedOffsetMin?: number;
  isEscalated?: boolean;
  escalationReason?: string;
  transferFromAgencyId?: string;
  transferReason?: string;
  supportCount: number;
  matchedKeywords: string[];
  evidenceImg?: string;
  resolutionImg?: string;
  resolutionNote?: string;
  rejectionReason?: string;
  tamperSequence3?: boolean;
}

const TICKET_SPECS: SeedTicketSpec[] = [
  {
    num: 1,
    title: "Kabel putus menjuntai dekat tiang PJU Jl. Pemuda",
    description:
      "Kabel putus menjuntai setinggi 1,5 meter di jalur motor depan kawasan perkantoran Jl. Pemuda. Berpotensi membahayakan pengendara saat sore hari.",
    category: "Lalu Lintas & Penerangan",
    location: "Jl. Pemuda No. 55",
    kelurahan: "Sekayu",
    rtRw: "02/04",
    agencyId: "dishub",
    priority: "EMERGENCY",
    urgencyScore: 96,
    status: "IN_PROGRESS",
    isAnonymous: false,
    reporterName: "Raka Pratama",
    reporterContact: "0812-8810-4401",
    createdMinutesAgo: 204, // 85% of 240 min -> WARNING
    slaMinutes: 240,
    firstResponseOffsetMin: 25,
    supportCount: 19,
    matchedKeywords: ["kabel putus"],
    evidenceImg: STREETLIGHT_IMAGE,
  },
  {
    num: 2,
    title: "Lampu lalu lintas mati total di Simpang Lima sisi barat",
    description:
      "Lampu lalu lintas mati sejak 6 jam lalu di persimpangan utama sehingga arus kendaraan dari empat arah saling mengunci.",
    category: "Lalu Lintas & Penerangan",
    location: "Simpang Lima Sisi Barat",
    kelurahan: "Karangkidul",
    rtRw: "01/02",
    agencyId: "dishub",
    priority: "EMERGENCY",
    urgencyScore: 94,
    status: "ACCEPTED",
    isAnonymous: true,
    createdMinutesAgo: 350, // > 240 min -> OVERDUE & Escalated
    slaMinutes: 240,
    firstResponseOffsetMin: 40,
    isEscalated: true,
    escalationReason:
      "Melewati batas SLA Darurat 4 jam pada persimpangan arteri utama.",
    supportCount: 34,
    matchedKeywords: ["lampu lalu lintas mati"],
    evidenceImg: STREETLIGHT_IMAGE,
  },
  {
    num: 3,
    title: "Jalan amblas selebar 1,2 meter di Jl. Pandanaran",
    description:
      "Permukaan aspal jalan amblas pasca hujan lebat dekat mulut saluran drainase, membahayakan kendaraan roda dua.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Pandanaran No. 32",
    kelurahan: "Mugassari",
    rtRw: "03/01",
    agencyId: "dpu",
    priority: "EMERGENCY",
    urgencyScore: 95,
    status: "IN_PROGRESS",
    isAnonymous: false,
    reporterName: "Dina Kartika",
    reporterContact: "dina.k@example.id",
    createdMinutesAgo: 130,
    slaMinutes: 240,
    firstResponseOffsetMin: 20,
    supportCount: 22,
    matchedKeywords: ["jalan amblas"],
    evidenceImg: ROAD_REPAIR_IMAGE,
  },
  {
    num: 4,
    title: "Jalan berlubang dalam sepanjang 40 meter di Jl. Majapahit",
    description:
      "Terdapat deretan lubang jalan berlubang cukup dalam di lajur kiri yang tertutup genangan air saat hujan.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Majapahit KM 4",
    kelurahan: "Pedurungan Kidul",
    rtRw: "05/03",
    agencyId: "dpu",
    priority: "HIGH",
    urgencyScore: 78,
    status: "ACCEPTED",
    isAnonymous: false,
    reporterName: "Wahyu Nugroho",
    reporterContact: "0813-4420-1922",
    createdMinutesAgo: 620,
    slaMinutes: 1440,
    firstResponseOffsetMin: 95,
    supportCount: 15,
    matchedKeywords: ["jalan berlubang"],
  },
  {
    num: 5,
    title: "Sampah menumpuk di TPS Pasar Peterongan belum terangkut",
    description:
      "Sampah menumpuk melebihi kapasitas bak kontainer sejak dua hari lalu dan menimbulkan bau menyengat ke jalan raya.",
    category: "Lingkungan & Kebersihan",
    location: "TPS Pasar Peterongan",
    kelurahan: "Peterongan",
    rtRw: "04/06",
    agencyId: "dlh",
    priority: "MEDIUM",
    urgencyScore: 65,
    status: "IN_PROGRESS",
    isAnonymous: true,
    createdMinutesAgo: 1850,
    slaMinutes: 4320,
    firstResponseOffsetMin: 180,
    supportCount: 12,
    matchedKeywords: ["sampah menumpuk"],
    evidenceImg: WASTE_CLEANUP_IMAGE,
  },
  {
    num: 6,
    title: "Pohon tumbang menutup setengah badan Jl. Pahlawan",
    description:
      "Pohon tumbang akibat angin kencang menimpa pagar taman dan menghambat jalur kiri Jl. Pahlawan.",
    category: "Lingkungan & Kebersihan",
    location: "Jl. Pahlawan depan Taman KB",
    kelurahan: "Pleburan",
    rtRw: "02/01",
    agencyId: "dlh",
    priority: "HIGH",
    urgencyScore: 88,
    status: "COMPLETED",
    isAnonymous: false,
    reporterName: "Fajar Kurniawan",
    reporterContact: "fajar.k@example.id",
    createdMinutesAgo: 2880,
    slaMinutes: 1440,
    firstResponseOffsetMin: 35,
    completedOffsetMin: 410, // Tepat waktu
    supportCount: 27,
    matchedKeywords: ["pohon tumbang"],
    evidenceImg: WASTE_CLEANUP_IMAGE,
    resolutionImg: WASTE_CLEANUP_IMAGE,
    resolutionNote:
      "Batang pohon telah dipotong dan dievakuasi armada DLH. Seluruh jalur lalu lintas Jl. Pahlawan kembali normal dan bersih.",
  },
  {
    num: 7,
    title: "Permohonan bantuan darurat lansia terdampak genangan",
    description:
      "Tiga keluarga lansia di gang rendah membutuhkan bantuan darurat logistik makanan dan selimut pasca luapan saluran semalam.",
    category: "Layanan Sosial",
    location: "Gg. Melati Barat No. 8",
    kelurahan: "Kaligawe",
    rtRw: "07/02",
    agencyId: "dinsos",
    priority: "HIGH",
    urgencyScore: 85,
    status: "IN_PROGRESS",
    isAnonymous: false,
    reporterName: "Suryani",
    reporterContact: "0856-9120-3310",
    createdMinutesAgo: 1120, // ~78% WARNING
    slaMinutes: 1440,
    firstResponseOffsetMin: 60,
    supportCount: 18,
    matchedKeywords: ["bantuan darurat"],
  },
  {
    num: 8,
    title: "Drainase tersumbat lumpur dan sampah di Jl. MT Haryono",
    description:
      "Saluran drainase tersumbat total di depan ruko sehingga setiap hujan 20 menit langsung timbul genangan setinggi lutut.",
    category: "Jalan & Infrastruktur",
    location: "Jl. MT Haryono No. 214",
    kelurahan: "Jagalan",
    rtRw: "03/05",
    agencyId: "dpu",
    priority: "HIGH",
    urgencyScore: 82,
    status: "ACCEPTED",
    isAnonymous: false,
    reporterName: "Andi Saputra",
    reporterContact: "andi.saputra@example.id",
    createdMinutesAgo: 1960, // > 1440 min -> OVERDUE & Escalated
    slaMinutes: 1440,
    firstResponseOffsetMin: 120,
    isEscalated: true,
    escalationReason:
      "Melewati SLA 24 jam setelah dialihkan dari DLH ke Dinas PU.",
    transferFromAgencyId: "dlh",
    transferReason:
      "Penyumbatan disebabkan kerusakan struktur gorong-gorong beton yang merupakan kewenangan Dinas Pekerjaan Umum.",
    supportCount: 25,
    matchedKeywords: ["drainase tersumbat"],
    evidenceImg: ROAD_REPAIR_IMAGE,
  },
  {
    num: 9,
    title: "Trotoar digunakan parkir liar mobil boks di Jl. Gajah Mada",
    description:
      "Trotoar pejalan kaki sepanjang 60 meter dipakai parkir bongkar muat sehingga pejalan kaki terpaksa turun ke badan jalan.",
    category: "Ketertiban Umum",
    location: "Jl. Gajah Mada No. 102",
    kelurahan: "Kembangsari",
    rtRw: "01/03",
    agencyId: "satpol",
    priority: "MEDIUM",
    urgencyScore: 58,
    status: "NEW",
    isAnonymous: true,
    createdMinutesAgo: 420,
    slaMinutes: 4320,
    supportCount: 9,
    matchedKeywords: ["trotoar"],
  },
  {
    num: 10,
    title: "Lampu jalan mati di 5 tiang sepanjang Jl. Dr. Cipto",
    description:
      "Lampu jalan mati sejak empat malam terakhir membuat akses menuju rumah sakit sangat gelap bagi pejalan kaki.",
    category: "Lalu Lintas & Penerangan",
    location: "Jl. Dr. Cipto segmen Selatan",
    kelurahan: "Sarirejo",
    rtRw: "04/02",
    agencyId: "dishub",
    priority: "MEDIUM",
    urgencyScore: 64,
    status: "NEW",
    isAnonymous: false,
    reporterName: "Bambang Setiawan",
    reporterContact: "0811-2901-7721",
    createdMinutesAgo: 510,
    slaMinutes: 4320,
    supportCount: 11,
    matchedKeywords: ["lampu jalan mati"],
  },
  {
    num: 11,
    title: "Lampu jalan mati di kawasan perumahan Jl. Lamper Tengah",
    description:
      "Lampu jalan mati di tiga persimpangan utama perumahan sejak pekan lalu sehingga warga khawatir rawan kecelakaan malam.",
    category: "Lalu Lintas & Penerangan",
    location: "Jl. Lamper Tengah Raya",
    kelurahan: "Lamper Tengah",
    rtRw: "06/04",
    agencyId: "dishub",
    priority: "MEDIUM",
    urgencyScore: 64,
    status: "COMPLETED",
    isAnonymous: false,
    reporterName: "Lestari Wulandari",
    reporterContact: "lestari.w@example.id",
    createdMinutesAgo: 7200,
    slaMinutes: 4320,
    firstResponseOffsetMin: 240,
    completedOffsetMin: 5160, // Completed LATE (3.58 days > 3 days)
    supportCount: 14,
    matchedKeywords: ["lampu jalan mati"],
    evidenceImg: STREETLIGHT_IMAGE,
    resolutionImg: STREETLIGHT_IMAGE,
    resolutionNote:
      "Seluruh modul LED dan kontaktor panel telah diganti. Keterlambatan terjadi akibat menunggu pengiriman komponen panel khusus.",
  },
  {
    num: 12,
    title: "Jalan berlubang membahayakan di turunan Jl. Sultan Agung",
    description:
      "Lubang berdiameter 70 cm tepat di jalur belokan turunan Jl. Sultan Agung sering membuat pengendara mengerem mendadak.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Sultan Agung No. 89",
    kelurahan: "Gajahmungkur",
    rtRw: "02/03",
    agencyId: "dpu",
    priority: "HIGH",
    urgencyScore: 78,
    status: "COMPLETED",
    isAnonymous: false,
    reporterName: "Yoga Prakoso",
    reporterContact: "0819-3302-1190",
    createdMinutesAgo: 4600,
    slaMinutes: 1440,
    firstResponseOffsetMin: 80,
    completedOffsetMin: 980,
    supportCount: 16,
    matchedKeywords: ["jalan berlubang"],
    evidenceImg: ROAD_REPAIR_IMAGE,
    resolutionImg: ROAD_REPAIR_IMAGE,
    resolutionNote:
      "Pengaspalan tambal sulam hotmix selesai dikerjakan dan permukaan jalan sudah rata kembali.",
  },
  {
    num: 13,
    title: "Sampah menumpuk di pinggir Sungai Banjir Kanal Timur",
    description:
      "Sampah menumpuk di bantaran inspeksi sungai dan rawan terbawa arus apabila hujan turun malam nanti.",
    category: "Lingkungan & Kebersihan",
    location: "Jl. Inspeksi BKT Sisi Utara",
    kelurahan: "Sawahbesar",
    rtRw: "08/01",
    agencyId: "dlh",
    priority: "MEDIUM",
    urgencyScore: 65,
    status: "COMPLETED",
    isAnonymous: true,
    createdMinutesAgo: 5400,
    slaMinutes: 4320,
    firstResponseOffsetMin: 160,
    completedOffsetMin: 1920,
    supportCount: 13,
    matchedKeywords: ["sampah menumpuk"],
    resolutionImg: WASTE_CLEANUP_IMAGE,
    resolutionNote:
      "Tim kebersihan DLH telah mengangkut 1,5 ton sampah menggunakan armada dump truck dan memasang papan imbauan.",
  },
  {
    num: 14,
    title: "Kabel putus dan tiang miring di simpang Jl. Imam Bonjol",
    description:
      "Kabel putus tersangkut dahan dan tiang PJU miring sekitar 15 derajat di sisi kiri simpang Jl. Imam Bonjol.",
    category: "Lalu Lintas & Penerangan",
    location: "Jl. Imam Bonjol No. 140",
    kelurahan: "Pendrikan Kidul",
    rtRw: "02/06",
    agencyId: "dishub",
    priority: "HIGH",
    urgencyScore: 91,
    status: "COMPLETED",
    isAnonymous: false,
    reporterName: "Hendra Kusuma",
    reporterContact: "hendra.k@example.id",
    createdMinutesAgo: 6100,
    slaMinutes: 1440,
    firstResponseOffsetMin: 45,
    completedOffsetMin: 1120,
    supportCount: 21,
    matchedKeywords: ["kabel putus"],
    evidenceImg: STREETLIGHT_IMAGE,
    resolutionImg: STREETLIGHT_IMAGE,
    resolutionNote:
      "Tiang PJU telah ditegakkan kembali dengan pondasi baru dan sambungan kabel dirapikan sesuai standar keamanan.",
    tamperSequence3: true, // Mandatory Tampered Demo on Sequence #3
  },
  {
    num: 15,
    title: "Keluhan kebisingan bengkel pribadi di area perumahan",
    description:
      "Suara kompresor dari bengkel rumahan tetangga terdengar keras saat jam istirahat siang pada akhir pekan.",
    category: "Ketertiban Umum",
    location: "Perumahan Bukit Sari Blok C4",
    kelurahan: "Ngesrep",
    rtRw: "05/08",
    agencyId: "satpol",
    priority: "LOW",
    urgencyScore: 38,
    status: "REJECTED",
    isAnonymous: false,
    reporterName: "Ratna Dewi",
    reporterContact: "ratna.dewi@example.id",
    createdMinutesAgo: 4900,
    slaMinutes: 10080,
    firstResponseOffsetMin: 210,
    completedOffsetMin: 1200,
    supportCount: 2,
    matchedKeywords: [],
    rejectionReason:
      "Hasil verifikasi lapangan menunjukkan aktivitas berada di dalam pekarangan pribadi dan tidak melanggar ambang batas kebisingan Perda Ketertiban Umum. Disarankan mediasi melalui pengurus RT/RW setempat.",
  },
  {
    num: 16,
    title: "Drainase tersumbat akar pohon di Jl. Ahmad Yani",
    description:
      "Mulut saluran air tertutup akar pohon tua sehingga air hujan menggenangi jalur sepeda.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Ahmad Yani No. 166",
    kelurahan: "Karangkidul",
    rtRw: "03/02",
    agencyId: "dpu",
    priority: "HIGH",
    urgencyScore: 82,
    status: "IN_PROGRESS",
    isAnonymous: false,
    reporterName: "Agus Salim",
    reporterContact: "0812-3321-0098",
    createdMinutesAgo: 1200, // 83% WARNING
    slaMinutes: 1440,
    firstResponseOffsetMin: 90,
    supportCount: 8,
    matchedKeywords: ["drainase tersumbat"],
  },
  {
    num: 17,
    title: "Penertiban pedagang di atas trotoar depan Stasiun Tawang",
    description:
      "Sebagian trotoar akses keluar stasiun dipenuhi lapak tidak berizin yang menyulitkan pengguna kursi roda.",
    category: "Ketertiban Umum",
    location: "Trotoar Jl. Taman Tawang",
    kelurahan: "Tanjung Mas",
    rtRw: "01/04",
    agencyId: "satpol",
    priority: "MEDIUM",
    urgencyScore: 58,
    status: "COMPLETED",
    isAnonymous: true,
    createdMinutesAgo: 6800,
    slaMinutes: 4320,
    firstResponseOffsetMin: 180,
    completedOffsetMin: 2100,
    supportCount: 17,
    matchedKeywords: ["trotoar"],
    resolutionNote:
      "Regu Satpol PP telah melaksanakan penertiban humanis dan merelokasi lapak ke zona UMKM yang disediakan.",
  },
  {
    num: 18,
    title: "Bantuan darurat obat-obatan dasar untuk posko warga",
    description:
      "Warga terdampak rob di pesisir utara membutuhkan bantuan darurat paket kesehatan dan air bersih.",
    category: "Layanan Sosial",
    location: "Posko RW 09 Tambak Lorok",
    kelurahan: "Tanjung Mas",
    rtRw: "04/09",
    agencyId: "dinsos",
    priority: "HIGH",
    urgencyScore: 85,
    status: "COMPLETED",
    isAnonymous: false,
    reporterName: "Mulyono",
    reporterContact: "0857-2219-4001",
    createdMinutesAgo: 3200,
    slaMinutes: 1440,
    firstResponseOffsetMin: 45,
    completedOffsetMin: 720,
    supportCount: 20,
    matchedKeywords: ["bantuan darurat"],
    resolutionNote:
      "Paket bantuan logistik, air bersih, dan obat dasar telah diserahkan kepada koordinator RW 09.",
  },
  {
    num: 19,
    title: "Pohon tumbang sebagian condong ke badan Jl. Siliwangi",
    description:
      "Dahan besar pohon angsana patah dan menggantung di atas jalur lambat Jl. Siliwangi.",
    category: "Lingkungan & Kebersihan",
    location: "Jl. Siliwangi KM 2",
    kelurahan: "Kembangarum",
    rtRw: "02/05",
    agencyId: "dlh",
    priority: "HIGH",
    urgencyScore: 88,
    status: "NEW",
    isAnonymous: false,
    reporterName: "Eko Susanto",
    reporterContact: "eko.s@example.id",
    createdMinutesAgo: 210,
    slaMinutes: 1440,
    supportCount: 6,
    matchedKeywords: ["pohon tumbang"],
  },
  {
    num: 20,
    title: "Jalan berlubang di depan SDN 02 Banyumanik",
    description:
      "Aspal terkelupas dan jalan berlubang tepat di area penyeberangan anak sekolah.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Setiabudi No. 74",
    kelurahan: "Banyumanik",
    rtRw: "06/02",
    agencyId: "dpu",
    priority: "HIGH",
    urgencyScore: 78,
    status: "COMPLETED",
    isAnonymous: false,
    reporterName: "Nurul Hidayah",
    reporterContact: "0813-9012-7740",
    createdMinutesAgo: 5800,
    slaMinutes: 1440,
    firstResponseOffsetMin: 110,
    completedOffsetMin: 1620, // Completed LATE
    supportCount: 15,
    matchedKeywords: ["jalan berlubang"],
    resolutionNote:
      "Perbaikan hotmix selesai dilaksanakan pada malam hari agar tidak mengganggu jam masuk sekolah.",
  },
  {
    num: 21,
    title: "Lampu lalu lintas mati arah timur simpang Kalibanteng",
    description:
      "Lampu lalu lintas mati pada lengan timur bundaran menyebabkan antrean panjang saat jam berangkat kerja.",
    category: "Lalu Lintas & Penerangan",
    location: "Bundaran Kalibanteng",
    kelurahan: "Kalibanteng Kulon",
    rtRw: "01/01",
    agencyId: "dishub",
    priority: "EMERGENCY",
    urgencyScore: 94,
    status: "COMPLETED",
    isAnonymous: true,
    createdMinutesAgo: 2200,
    slaMinutes: 240,
    firstResponseOffsetMin: 18,
    completedOffsetMin: 185,
    supportCount: 28,
    matchedKeywords: ["lampu lalu lintas mati"],
    resolutionNote:
      "Modul kontroler ATCS diganti baru dan sinkronisasi fase kembali normal dalam 3 jam.",
  },
  {
    num: 22,
    title: "Trotoar rusak dan tertutup reklame liar di Jl. Pemuda",
    description:
      "Papan reklame tanpa izin berdiri di tengah trotoar dan menghalangi jalur pemandu tunanetra.",
    category: "Ketertiban Umum",
    location: "Jl. Pemuda No. 112",
    kelurahan: "Sekayu",
    rtRw: "01/04",
    agencyId: "satpol",
    priority: "MEDIUM",
    urgencyScore: 58,
    status: "IN_PROGRESS",
    isAnonymous: false,
    reporterName: "Galih Ramadhan",
    reporterContact: "galih.r@example.id",
    createdMinutesAgo: 3500, // 81% WARNING
    slaMinutes: 4320,
    firstResponseOffsetMin: 260,
    supportCount: 7,
    matchedKeywords: ["trotoar"],
  },
  {
    num: 23,
    title: "Sampah menumpuk di belakang Pasar Bulu",
    description:
      "Sisa sayur dan kemasan plastik menumpuk di jalur belakang pasar dan belum diangkut sejak kemarin.",
    category: "Lingkungan & Kebersihan",
    location: "Jl. Mgr Sugiyopranoto Belakang Pasar",
    kelurahan: "Barusari",
    rtRw: "04/03",
    agencyId: "dlh",
    priority: "MEDIUM",
    urgencyScore: 65,
    status: "ACCEPTED",
    isAnonymous: false,
    reporterName: "Wati Suryani",
    reporterContact: "0852-7741-2209",
    createdMinutesAgo: 1240,
    slaMinutes: 4320,
    firstResponseOffsetMin: 145,
    supportCount: 10,
    matchedKeywords: ["sampah menumpuk"],
  },
  {
    num: 24,
    title: "Bantuan darurat untuk warga kehilangan tempat tinggal kebakaran",
    description:
      "Dua rumah di gang padat mengalami kebakaran ringan malam tadi, warga memerlukan bantuan darurat terpal dan makanan.",
    category: "Layanan Sosial",
    location: "Gg. Cempaka III No. 14",
    kelurahan: "Rejomulyo",
    rtRw: "03/07",
    agencyId: "dinsos",
    priority: "HIGH",
    urgencyScore: 85,
    status: "ACCEPTED",
    isAnonymous: false,
    reporterName: "Heri Purnomo",
    reporterContact: "0812-7709-8821",
    createdMinutesAgo: 1710, // > 1440 min -> OVERDUE & Escalated
    slaMinutes: 1440,
    firstResponseOffsetMin: 55,
    isEscalated: true,
    escalationReason:
      "SLA 24 jam terlewati menunggu verifikasi distribusi gudang logistik.",
    supportCount: 19,
    matchedKeywords: ["bantuan darurat"],
  },
  {
    num: 25,
    title: "Jalan amblas kecil dekat jembatan Jl. Kaligarang",
    description:
      "Oprit jembatan menunjukkan retakan dan jalan amblas selebar 50 cm yang semakin melebar dilalui truk.",
    category: "Jalan & Infrastruktur",
    location: "Jembatan Jl. Kaligarang",
    kelurahan: "Barusari",
    rtRw: "02/01",
    agencyId: "dpu",
    priority: "EMERGENCY",
    urgencyScore: 95,
    status: "COMPLETED",
    isAnonymous: false,
    reporterName: "Irwan Hakim",
    reporterContact: "irwan.h@example.id",
    createdMinutesAgo: 3800,
    slaMinutes: 240,
    firstResponseOffsetMin: 22,
    completedOffsetMin: 215,
    supportCount: 24,
    matchedKeywords: ["jalan amblas"],
    resolutionImg: ROAD_REPAIR_IMAGE,
    resolutionNote:
      "Tim darurat DPU telah melakukan penimbunan struktur dasar dan pelapisan aspal pengaman.",
  },
  {
    num: 26,
    title: "Lampu jalan mati di taman bermain RW 04 Tembalang",
    description:
      "Dua lampu penerangan di sisi utara taman lingkungan padam sejak hujan petir pekan lalu.",
    category: "Lalu Lintas & Penerangan",
    location: "Taman RW 04 Jl. Sirojudin",
    kelurahan: "Tembalang",
    rtRw: "04/04",
    agencyId: "dishub",
    priority: "MEDIUM",
    urgencyScore: 64,
    status: "COMPLETED",
    isAnonymous: true,
    createdMinutesAgo: 8100,
    slaMinutes: 4320,
    firstResponseOffsetMin: 310,
    completedOffsetMin: 2800,
    supportCount: 5,
    matchedKeywords: ["lampu jalan mati"],
    resolutionNote: "Ballast dan lampu LED 60W telah diganti serta berfungsi normal.",
  },
  {
    num: 27,
    title: "Drainase tersumbat limbah proyek di Jl. Indraprasta",
    description:
      "Sisa adukan semen proyek mengeras di saluran drainase tersumbat sehingga air tidak mengalir ke sungai.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Indraprasta No. 45",
    kelurahan: "Pendrikan Lor",
    rtRw: "05/02",
    agencyId: "dpu",
    priority: "HIGH",
    urgencyScore: 82,
    status: "COMPLETED",
    isAnonymous: false,
    reporterName: "Tania Putri",
    reporterContact: "tania.p@example.id",
    createdMinutesAgo: 5100,
    slaMinutes: 1440,
    firstResponseOffsetMin: 70,
    completedOffsetMin: 1180,
    supportCount: 11,
    matchedKeywords: ["drainase tersumbat"],
    resolutionNote:
      "Endapan semen telah dibongkar oleh tim pemeliharaan saluran dan aliran kembali lancar.",
  },
  {
    num: 28,
    title: "Penertiban spanduk komersial melintang di Jl. Brigjen Sudiarto",
    description:
      "Beberapa spanduk promosi dipasang melintang rendah di tiang lampu dan menghalangi rambu petunjuk arah.",
    category: "Ketertiban Umum",
    location: "Jl. Brigjen Sudiarto No. 210",
    kelurahan: "Palebon",
    rtRw: "03/06",
    agencyId: "satpol",
    priority: "LOW",
    urgencyScore: 44,
    status: "COMPLETED",
    isAnonymous: true,
    createdMinutesAgo: 8600,
    slaMinutes: 10080,
    firstResponseOffsetMin: 340,
    completedOffsetMin: 3120,
    supportCount: 4,
    matchedKeywords: [],
    resolutionNote:
      "Sebanyak 6 spanduk tidak berizin telah ditertibkan oleh regu patroli Satpol PP.",
  },
  {
    num: 29,
    title: "Pohon tumbang menimpa kabel telepon di Jl. Veteran",
    description:
      "Pohon tua tumbang saat hujan sore dan menekan jalur kabel telekomunikasi dekat halte.",
    category: "Lingkungan & Kebersihan",
    location: "Jl. Veteran No. 19",
    kelurahan: "Lempongsari",
    rtRw: "01/02",
    agencyId: "dlh",
    priority: "HIGH",
    urgencyScore: 88,
    status: "COMPLETED",
    isAnonymous: false,
    reporterName: "Arief Hidayat",
    reporterContact: "0812-6610-3902",
    createdMinutesAgo: 3900,
    slaMinutes: 1440,
    firstResponseOffsetMin: 50,
    completedOffsetMin: 610,
    supportCount: 13,
    matchedKeywords: ["pohon tumbang"],
    resolutionNote:
      "Pemangkasan dan pengangkutan batang pohon selesai, area halte aman dilalui.",
  },
  {
    num: 30,
    title: "Usulan pendataan ulang warga rentan untuk layanan sosial",
    description:
      "Beberapa keluarga pekerja informal baru di RW 06 memerlukan informasi verifikasi layanan sosial kelurahan.",
    category: "Layanan Sosial",
    location: "Balai RW 06 Kelurahan Muktiharjo",
    kelurahan: "Muktiharjo Kidul",
    rtRw: "02/06",
    agencyId: "dinsos",
    priority: "LOW",
    urgencyScore: 46,
    status: "NEW",
    isAnonymous: false,
    reporterName: "Siti Aminah",
    reporterContact: "0858-9901-4430",
    createdMinutesAgo: 680,
    slaMinutes: 10080,
    supportCount: 6,
    matchedKeywords: [],
  },
  {
    num: 31,
    title: "Sampah menumpuk liar di lahan kosong Jl. Wolter Monginsidi",
    description:
      "Warga membuang sampah rumah tangga sembarangan hingga sampah menumpuk di pinggir jalan utama.",
    category: "Lingkungan & Kebersihan",
    location: "Jl. Wolter Monginsidi No. 88",
    kelurahan: "Bangetayu Wetan",
    rtRw: "07/03",
    agencyId: "dlh",
    priority: "MEDIUM",
    urgencyScore: 65,
    status: "IN_PROGRESS",
    isAnonymous: true,
    createdMinutesAgo: 4680, // > 4320 min -> OVERDUE & Escalated
    slaMinutes: 4320,
    firstResponseOffsetMin: 240,
    isEscalated: true,
    escalationReason:
      "Melewati SLA 3 hari karena membutuhkan koordinasi alat berat pengangkut.",
    transferFromAgencyId: "satpol",
    transferReason:
      "Pembersihan volume sampah besar memerlukan armada operasional Dinas Lingkungan Hidup.",
    supportCount: 16,
    matchedKeywords: ["sampah menumpuk"],
  },
  {
    num: 32,
    title: "Permintaan pengecatan ulang marka zebra cross depan Puskesmas",
    description:
      "Garis marka penyeberangan sudah pudar sehingga kendaraan jarang memperlambat laju di depan Puskesmas.",
    category: "Lalu Lintas & Penerangan",
    location: "Jl. Halmahera Raya No. 38",
    kelurahan: "Karangtempel",
    rtRw: "02/03",
    agencyId: "dishub",
    priority: "LOW",
    urgencyScore: 48,
    status: "NEW",
    isAnonymous: false,
    reporterName: "Dr. Rina Marlina",
    reporterContact: "rina.m@example.id",
    createdMinutesAgo: 300,
    slaMinutes: 10080,
    supportCount: 9,
    matchedKeywords: [],
  },
];

function createEventBlock(
  ticketId: string,
  ticketCode: string,
  sequence: number,
  timestamp: string,
  actorLabel: string,
  eventType: AuditEventType,
  publicSummary: string,
  prevHash: string,
  internalNote?: string,
  tamperHash?: boolean,
): AuditEvent {
  const payload: Record<string, string | number | boolean | null> = {
    ticketCode,
    sequence,
    timestamp,
    actorLabel,
    eventType,
    publicSummary,
  };
  const expectedHash = computeAuditHash(payload, prevHash);
  // Intentional tamper simulation for CIV-2026-014 sequence #3
  const currentHash = tamperHash
    ? `deadbeef0014tampered${expectedHash.slice(20)}`
    : expectedHash;

  return {
    id: `aud-${ticketId}-${sequence}`,
    ticketId,
    ticketCode,
    sequence,
    timestamp,
    actorLabel,
    eventType,
    publicSummary,
    internalNote,
    prevHash,
    currentHash,
    expectedHash,
    payload,
  };
}

export function createInitialSeedDataset(): {
  tickets: Ticket[];
  auditEvents: AuditEvent[];
} {
  const now = Date.now();
  const tickets: Ticket[] = [];
  const auditEvents: AuditEvent[] = [];

  const agencyNameMap = new Map(INITIAL_AGENCIES.map((a) => [a.id, a.name]));

  for (const spec of TICKET_SPECS) {
    const id = `tkt-${String(spec.num).padStart(3, "0")}`;
    const trackingCode = `CIV-2026-${String(spec.num).padStart(3, "0")}`;
    const createdMs = now - spec.createdMinutesAgo * 60_000;
    const createdAt = new Date(createdMs).toISOString();
    const slaDeadline = new Date(
      createdMs + spec.slaMinutes * 60_000,
    ).toISOString();
    const firstResponseAt = spec.firstResponseOffsetMin
      ? new Date(createdMs + spec.firstResponseOffsetMin * 60_000).toISOString()
      : undefined;
    const completedAt = spec.completedOffsetMin
      ? new Date(createdMs + spec.completedOffsetMin * 60_000).toISOString()
      : undefined;

    const updatedMs = completedAt
      ? new Date(completedAt).getTime()
      : firstResponseAt
        ? Math.min(now - 10 * 60_000, new Date(firstResponseAt).getTime() + 90 * 60_000)
        : createdMs;
    const updatedAt = new Date(Math.max(createdMs, updatedMs)).toISOString();

    const transferHistory = spec.transferFromAgencyId
      ? [
          {
            id: `trf-${id}-1`,
            fromAgencyId: spec.transferFromAgencyId,
            toAgencyId: spec.agencyId,
            reason:
              spec.transferReason ||
              "Dialihkan sesuai kewenangan teknis instansi.",
            actorLabel: `Petugas ${agencyNameMap.get(spec.transferFromAgencyId) || "Instansi"}`,
            timestamp: new Date(createdMs + 75 * 60_000).toISOString(),
          },
        ]
      : [];

    const attachments = spec.evidenceImg
      ? [
          {
            id: `att-${id}-1`,
            name: `bukti-laporan-${trackingCode.toLowerCase()}.jpg`,
            sizeKb: 420,
            type: "image/jpeg",
            uploadedAt: createdAt,
            uploadedBy: "CITIZEN" as const,
            previewUrl: spec.evidenceImg,
          },
        ]
      : [];

    const resolutionAttachments = spec.resolutionImg
      ? [
          {
            id: `res-${id}-1`,
            name: `bukti-selesai-${trackingCode.toLowerCase()}.jpg`,
            sizeKb: 510,
            type: "image/jpeg",
            uploadedAt: completedAt || updatedAt,
            uploadedBy: "OFFICER" as const,
            previewUrl: spec.resolutionImg,
          },
        ]
      : [];

    const agencyName = agencyNameMap.get(spec.agencyId) || spec.agencyId;

    const ticket: Ticket = {
      id,
      trackingCode,
      title: spec.title,
      description: spec.description,
      category: spec.category,
      location: spec.location,
      kelurahan: spec.kelurahan,
      rtRw: spec.rtRw,
      agencyId: spec.agencyId,
      priority: spec.priority,
      urgencyScore: spec.urgencyScore,
      status: spec.status,
      isAnonymous: spec.isAnonymous,
      reporterName: spec.isAnonymous ? undefined : spec.reporterName,
      reporterContact: spec.isAnonymous ? undefined : spec.reporterContact,
      createdAt,
      updatedAt,
      firstResponseAt,
      completedAt,
      slaMinutes: spec.slaMinutes,
      slaDeadline,
      isEscalated: Boolean(spec.isEscalated),
      escalationReason: spec.escalationReason,
      transferCount: transferHistory.length,
      transferHistory,
      supportCount: spec.supportCount,
      triageReason:
        spec.matchedKeywords.length > 0
          ? `Cocok kata kunci "${spec.matchedKeywords.join('", "')}" → ${agencyName}.`
          : `Penetapan kategori "${spec.category}" → ${agencyName}.`,
      matchedKeywords: spec.matchedKeywords,
      attachments,
      resolutionAttachments,
      resolutionNote: spec.resolutionNote,
      rejectionReason: spec.rejectionReason,
    };

    tickets.push(ticket);

    // Build SHA-256 audit chain for this ticket
    let prevHash = "GENESIS-CIVITAS-2026";
    let seq = 1;

    const ev1 = createEventBlock(
      id,
      trackingCode,
      seq++,
      createdAt,
      "Sistem Smart Triage",
      "CREATED",
      `Laporan ${spec.isAnonymous ? "anonim " : ""}masuk dan ditetapkan ke ${agencyName} (Skor Urgensi ${spec.urgencyScore}).`,
      prevHash,
    );
    auditEvents.push(ev1);
    prevHash = ev1.currentHash;

    if (transferHistory.length > 0) {
      const tr = transferHistory[0];
      const evTr = createEventBlock(
        id,
        trackingCode,
        seq++,
        tr.timestamp,
        tr.actorLabel,
        "TRANSFERRED",
        `Dialihkan ke ${agencyName}. Alasan: ${tr.reason} (SLA awal tidak di-reset).`,
        prevHash,
        "Koordinasi lintas dinas selesai dicatat di log internal.",
      );
      auditEvents.push(evTr);
      prevHash = evTr.currentHash;
    }

    if (spec.status !== "NEW") {
      const accTime =
        firstResponseAt || new Date(createdMs + 45 * 60_000).toISOString();
      const evAcc = createEventBlock(
        id,
        trackingCode,
        seq++,
        accTime,
        `Petugas ${agencyName}`,
        "ACCEPTED",
        `Laporan diterima dan diverifikasi oleh petugas ${agencyName}.`,
        prevHash,
        `Prioritas internal: ${spec.priority}. Penjadwalan tim lapangan sektor ${spec.kelurahan}.`,
      );
      auditEvents.push(evAcc);
      prevHash = evAcc.currentHash;
    }

    if (spec.status === "IN_PROGRESS" || spec.status === "COMPLETED") {
      const progTime = new Date(
        createdMs + Math.max(90, (spec.firstResponseOffsetMin || 40) + 55) * 60_000,
      ).toISOString();
      const evProg = createEventBlock(
        id,
        trackingCode,
        seq++,
        progTime,
        `Tim Lapangan ${agencyName}`,
        "STATUS_CHANGED",
        `Status diperbarui menjadi DIPROSES. Tim teknis melakukan penanganan langsung di ${spec.location}.`,
        prevHash,
        "Unit kendaraan operasional berangkat menuju lokasi dengan perlengkapan standar.",
        Boolean(spec.tamperSequence3),
      );
      auditEvents.push(evProg);
      prevHash = evProg.currentHash;
    }

    if (spec.isEscalated) {
      const escTime = new Date(
        createdMs + (spec.slaMinutes + 15) * 60_000,
      ).toISOString();
      const evEsc = createEventBlock(
        id,
        trackingCode,
        seq++,
        escTime,
        "Sistem Monitoring SLA",
        "ESCALATED",
        `Eskalasi otomatis aktif: ${spec.escalationReason || "Melewati tenggat waktu SLA."}`,
        prevHash,
      );
      auditEvents.push(evEsc);
      prevHash = evEsc.currentHash;
    }

    if (spec.status === "COMPLETED") {
      const evDone = createEventBlock(
        id,
        trackingCode,
        seq++,
        completedAt || updatedAt,
        `Petugas ${agencyName}`,
        "COMPLETED",
        spec.resolutionNote || "Penanganan lapangan selesai dilaksanakan dengan bukti dokumentasi.",
        prevHash,
      );
      auditEvents.push(evDone);
      prevHash = evDone.currentHash;
    }

    if (spec.status === "REJECTED") {
      const evRej = createEventBlock(
        id,
        trackingCode,
        seq++,
        completedAt || updatedAt,
        `Petugas ${agencyName}`,
        "REJECTED",
        `Laporan ditolak. Alasan publik: ${spec.rejectionReason || "Tidak termasuk kewenangan layanan publik."}`,
        prevHash,
      );
      auditEvents.push(evRej);
      prevHash = evRej.currentHash;
    }
  }

  return { tickets, auditEvents };
}
