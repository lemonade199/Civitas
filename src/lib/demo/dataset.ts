import { createHash } from "node:crypto";
import type { TicketPriority, TicketStatus } from "../../types/database";

export interface DemoAgency {
  id: string;
  code: string;
  name: string;
  description: string;
  isActive: boolean;
}

export interface DemoTicketEvent {
  id: string;
  sequenceNumber: number;
  eventType: string;
  actorId: string | null;
  actorName: string;
  publicNote: string | null;
  internalNote: string | null;
  createdAt: string;
}

export interface DemoAuditRecord {
  id: string;
  ticketId: string;
  sequenceNumber: number;
  eventType: string;
  payload: Record<string, unknown>;
  actorId: string | null;
  prevHash: string;
  currentHash: string;
  createdAt: string;
}

export interface DemoTicket {
  id: string;
  trackingCode: string;
  title: string;
  description: string;
  category: string;
  locationText: string;
  priority: TicketPriority;
  status: TicketStatus;
  urgencyScore: number;
  triageReason: string;
  matchedKeywords: string[];
  agencyId: string;
  isAnonymous: boolean;
  hasEvidence: boolean;
  slaDurationMinutes: number;
  slaDeadline: string;
  isEscalated: boolean;
  escalationReason: string | null;
  transferCount: number;
  supportCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  events: DemoTicketEvent[];
  tamperTestCase: boolean;
}

export interface DemoDataset {
  generatedAtMs: number;
  agencies: DemoAgency[];
  tickets: DemoTicket[];
  auditLogs: DemoAuditRecord[];
}

const DEMO_GENESIS_HASH = "0".repeat(64);
const MIN_MS = 60_000;
const HOUR_MS = 60 * MIN_MS;
const DAY_MS = 24 * HOUR_MS;

function canonicalizeDemoJson(value: unknown): string {
  if (value === null || value === undefined || typeof value !== "object") {
    return value === undefined ? "null" : JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value
      .map((item) => (item === undefined ? "null" : canonicalizeDemoJson(item)))
      .join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const entries = sortedKeys
    .filter((key) => record[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${canonicalizeDemoJson(record[key])}`);
  return `{${entries.join(",")}}`;
}

function computeDemoAuditHash(input: {
  ticketId: string;
  actorId: string | null;
  prevHash: string;
  sequenceNumber: number;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}): string {
  const canonical = canonicalizeDemoJson({
    ticketId: input.ticketId,
    actorId: input.actorId,
    prevHash: input.prevHash,
    sequenceNumber: input.sequenceNumber,
    eventType: input.eventType,
    payload: input.payload,
    createdAt: new Date(input.createdAt).toISOString(),
  });
  return createHash("sha256").update(canonical).digest("hex");
}

export const DEMO_AGENCIES: DemoAgency[] = [
  {
    id: "demo-ag-dishub",
    code: "DISHUB",
    name: "Dinas Perhubungan",
    description:
      "Pengelolaan lalu lintas, rambu jalan, PJU, dan keselamatan transportasi.",
    isActive: true,
  },
  {
    id: "demo-ag-dpu",
    code: "DPU",
    name: "Dinas Pekerjaan Umum",
    description:
      "Perbaikan jalan berlubang, jembatan, trotoar, dan drainase kota.",
    isActive: true,
  },
  {
    id: "demo-ag-dlh",
    code: "DLH",
    name: "Dinas Lingkungan Hidup",
    description:
      "Penanganan sampah liar, pencemaran saluran air, dan pohon tumbang.",
    isActive: true,
  },
  {
    id: "demo-ag-satpol",
    code: "SATPOL",
    name: "Satpol PP",
    description:
      "Penegakan ketertiban umum dan penertiban fasilitas publik.",
    isActive: true,
  },
  {
    id: "demo-ag-dinsos",
    code: "DINSOS",
    name: "Dinas Sosial",
    description:
      "Penanganan warga rentan dan bantuan sosial darurat masyarakat.",
    isActive: true,
  },
];

interface SeedSpec {
  title: string;
  description: string;
  category: string;
  locationText: string;
  agencyId: string;
  priority: TicketPriority;
  status: TicketStatus;
  urgencyScore: number;
  keywords: string[];
  createdAgoMs: number;
  slaMinutes: number;
  isAnonymous?: boolean;
  hasEvidence?: boolean;
  transferCount?: number;
  isEscalated?: boolean;
  completedAgoMs?: number;
  tamperTestCase?: boolean;
}

const DEMO_SPECS: SeedSpec[] = [
  // 1-5: EMERGENCY & HIGH (including overdue, warning, safe, transferred)
  {
    title: "Kabel listrik PJU putus menjuntai di Simpang Lima",
    description: "Kabel lampu jalan putus dan menyentuh genangan air di trotoar.",
    category: "Lalu Lintas & Penerangan",
    locationText: "Jl. Pahlawan, Kel. Pleburan",
    agencyId: "demo-ag-dishub",
    priority: "EMERGENCY",
    status: "IN_PROGRESS",
    urgencyScore: 96,
    keywords: ["kabel putus", "lampu jalan"],
    createdAgoMs: 2 * HOUR_MS,
    slaMinutes: 240,
    hasEvidence: true,
  },
  {
    title: "Lampu lalu lintas mati total di Perempatan Kalibanteng",
    description: "Semua arah lampu merah padam sehingga terjadi kemacetan parah.",
    category: "Lalu Lintas & Penerangan",
    locationText: "Jl. Siliwangi, Kel. Kalibanteng",
    agencyId: "demo-ag-dishub",
    priority: "EMERGENCY",
    status: "ACCEPTED",
    urgencyScore: 94,
    keywords: ["lampu lalu lintas mati"],
    createdAgoMs: 5 * HOUR_MS,
    slaMinutes: 240,
    isEscalated: true,
    hasEvidence: true,
  },
  {
    title: "Jalan amblas selebar 2 meter di depan pasar",
    description: "Aspal amblas cukup dalam dan membahayakan pengendara motor.",
    category: "Jalan & Infrastruktur",
    locationText: "Jl. Brigjen Katamso, Kel. Karangturi",
    agencyId: "demo-ag-dpu",
    priority: "EMERGENCY",
    status: "IN_PROGRESS",
    urgencyScore: 95,
    keywords: ["jalan amblas"],
    createdAgoMs: 3.3 * HOUR_MS,
    slaMinutes: 240,
    hasEvidence: true,
  },
  {
    title: "Pohon tumbang menutup dua jalur akses utama",
    description: "Pohon besar roboh akibat angin kencang dan menimpa pagar.",
    category: "Lingkungan & Kebersihan",
    locationText: "Jl. Dr. Sutomo, Kel. Barusari",
    agencyId: "demo-ag-dlh",
    priority: "HIGH",
    status: "COMPLETED",
    urgencyScore: 88,
    keywords: ["pohon tumbang"],
    createdAgoMs: 20 * HOUR_MS,
    slaMinutes: 1440,
    completedAgoMs: 8 * HOUR_MS,
    hasEvidence: true,
  },
  {
    title: "Jalan berlubang dalam di turunan Gombel",
    description: "Beberapa pengendara hampir terjatuh saat malam hari.",
    category: "Jalan & Infrastruktur",
    locationText: "Jl. Setiabudi, Kel. Ngesrep",
    agencyId: "demo-ag-dpu",
    priority: "HIGH",
    status: "IN_PROGRESS",
    urgencyScore: 80,
    keywords: ["jalan berlubang"],
    createdAgoMs: 28 * HOUR_MS,
    slaMinutes: 1440,
    isEscalated: true,
    transferCount: 1,
    hasEvidence: true,
  },
  // 6-15: Mix of statuses, anonymous, transferred, and #14 tamper test case
  {
    title: "Drainase tersumbat menyebabkan banjir setinggi lutut",
    description: "Saluran air penuh sedimen dan sampah plastik saat hujan.",
    category: "Jalan & Infrastruktur",
    locationText: "Jl. Majapahit, Kel. Pedurungan",
    agencyId: "demo-ag-dpu",
    priority: "HIGH",
    status: "COMPLETED",
    urgencyScore: 82,
    keywords: ["drainase tersumbat"],
    createdAgoMs: 36 * HOUR_MS,
    slaMinutes: 1440,
    completedAgoMs: 18 * HOUR_MS,
    hasEvidence: true,
  },
  {
    title: "Sampah menumpuk di TPS liar pinggir sungai",
    description: "Bau menyengat mengganggu warga sekitar selama empat hari.",
    category: "Lingkungan & Kebersihan",
    locationText: "Jl. Kaligarang, Kel. Bendungan",
    agencyId: "demo-ag-dlh",
    priority: "MEDIUM",
    status: "ACCEPTED",
    urgencyScore: 65,
    keywords: ["sampah menumpuk"],
    createdAgoMs: 60 * HOUR_MS,
    slaMinutes: 4320,
    isAnonymous: true,
  },
  {
    title: "Lampu jalan mati sepanjang 300 meter di jalur sekolah",
    description: "Area gelap gulita setelah pukul 18.00 dan rawan kecelakaan.",
    category: "Lalu Lintas & Penerangan",
    locationText: "Jl. Tentara Pelajar, Kel. Lamper Kidul",
    agencyId: "demo-ag-dishub",
    priority: "MEDIUM",
    status: "NEW",
    urgencyScore: 64,
    keywords: ["lampu jalan mati"],
    createdAgoMs: 6 * HOUR_MS,
    slaMinutes: 4320,
  },
  {
    title: "PKL menutup trotoar pejalan kaki dekat terminal",
    description: "Pejalan kaki terpaksa turun ke badan jalan yang padat.",
    category: "Ketertiban Umum",
    locationText: "Jl. Soekarno Hatta, Kel. Tlogosari",
    agencyId: "demo-ag-satpol",
    priority: "MEDIUM",
    status: "IN_PROGRESS",
    urgencyScore: 58,
    keywords: ["pkl trotoar"],
    createdAgoMs: 80 * HOUR_MS,
    slaMinutes: 4320,
    isEscalated: true,
    isAnonymous: true,
  },
  {
    title: "Bantuan darurat lansia terlantar pasca banjir lokal",
    description: "Membutuhkan paket sembako dan pemeriksaan kesehatan dasar.",
    category: "Layanan Sosial",
    locationText: "Jl. Pengapon, Kel. Kemijen",
    agencyId: "demo-ag-dinsos",
    priority: "HIGH",
    status: "COMPLETED",
    urgencyScore: 85,
    keywords: ["bantuan darurat"],
    createdAgoMs: 16 * HOUR_MS,
    slaMinutes: 1440,
    completedAgoMs: 6 * HOUR_MS,
    hasEvidence: true,
  },
  {
    title: "Trotoar pecah membahayakan pengguna kursi roda",
    description: "Penutup gorong-gorong trotoar patah dan berlubang.",
    category: "Jalan & Infrastruktur",
    locationText: "Jl. Pandanaran, Kel. Mugassari",
    agencyId: "demo-ag-dpu",
    priority: "MEDIUM",
    status: "COMPLETED",
    urgencyScore: 62,
    keywords: ["trotoar"],
    createdAgoMs: 4 * DAY_MS,
    slaMinutes: 4320,
    completedAgoMs: 2 * DAY_MS,
  },
  {
    title: "Rambu dilarang parkir roboh di tikungan sempit",
    description: "Besi rambu miring ke arah jalan dan rawan tersenggol truk.",
    category: "Lalu Lintas & Penerangan",
    locationText: "Jl. Ahmad Yani, Kel. Karangkidul",
    agencyId: "demo-ag-dishub",
    priority: "MEDIUM",
    status: "COMPLETED",
    urgencyScore: 60,
    keywords: ["rambu"],
    createdAgoMs: 5 * DAY_MS,
    slaMinutes: 4320,
    completedAgoMs: 1.5 * DAY_MS,
  },
  {
    title: "Laporan ganda pengaspalan ulang gang perumahan",
    description: "Lokasi sudah masuk jadwal pemeliharaan tahun berjalan.",
    category: "Jalan & Infrastruktur",
    locationText: "Jl. Menoreh Tengah, Kel. Sampangan",
    agencyId: "demo-ag-dpu",
    priority: "LOW",
    status: "REJECTED",
    urgencyScore: 40,
    keywords: [],
    createdAgoMs: 3 * DAY_MS,
    slaMinutes: 10080,
  },
  {
    title: "Uji integritas audit: lampu jalan mati di jalur lingkar",
    description: "Tiket simulasi terkontrol untuk menguji deteksi manipulasi SHA-256.",
    category: "Lalu Lintas & Penerangan",
    locationText: "Jl. Arteri Utara, Kel. Bandarharjo",
    agencyId: "demo-ag-dishub",
    priority: "MEDIUM",
    status: "IN_PROGRESS",
    urgencyScore: 64,
    keywords: ["lampu jalan mati"],
    createdAgoMs: 18 * HOUR_MS,
    slaMinutes: 4320,
    hasEvidence: true,
    tamperTestCase: true,
  },
  {
    title: "Limbah rumah tangga mencemari selokan warga",
    description: "Air selokan berubah hitam dan berbau menyengat setiap pagi.",
    category: "Lingkungan & Kebersihan",
    locationText: "Jl. Lamongan Raya, Kel. Bendan Ngisor",
    agencyId: "demo-ag-dlh",
    priority: "MEDIUM",
    status: "NEW",
    urgencyScore: 66,
    keywords: ["pencemaran"],
    createdAgoMs: 10 * HOUR_MS,
    slaMinutes: 4320,
    isAnonymous: true,
  },
  // 16-35: Additional realistic tickets across 5 agencies & 7-day spread
  {
    title: "Jalan berlubang di depan Puskesmas",
    description: "Lubang berair menyulitkan ambulans yang keluar masuk.",
    category: "Jalan & Infrastruktur",
    locationText: "Jl. Halmahera, Kel. Karangtempel",
    agencyId: "demo-ag-dpu",
    priority: "HIGH",
    status: "COMPLETED",
    urgencyScore: 78,
    keywords: ["jalan berlubang"],
    createdAgoMs: 2 * DAY_MS,
    slaMinutes: 1440,
    completedAgoMs: 1.2 * DAY_MS,
  },
  {
    title: "Sampah menumpuk di belakang pasar tradisional",
    description: "Kontainer sampah penuh belum diangkut sejak dua hari lalu.",
    category: "Lingkungan & Kebersihan",
    locationText: "Jl. Peterongan, Kel. Peterongan",
    agencyId: "demo-ag-dlh",
    priority: "MEDIUM",
    status: "COMPLETED",
    urgencyScore: 65,
    keywords: ["sampah menumpuk"],
    createdAgoMs: 4.5 * DAY_MS,
    slaMinutes: 4320,
    completedAgoMs: 2.5 * DAY_MS,
  },
  {
    title: "Spanduk liar menutupi rambu penunjuk arah",
    description: "Pengendara kesulitan membaca arah belok di persimpangan.",
    category: "Ketertiban Umum",
    locationText: "Jl. Pemuda, Kel. Sekayu",
    agencyId: "demo-ag-satpol",
    priority: "LOW",
    status: "COMPLETED",
    urgencyScore: 45,
    keywords: [],
    createdAgoMs: 5.5 * DAY_MS,
    slaMinutes: 10080,
    completedAgoMs: 3 * DAY_MS,
    transferCount: 1,
  },
  {
    title: "Bantuan darurat keluarga terdampak atap roboh",
    description: "Atap rumah warga tidak mampu ambruk setelah hujan deras.",
    category: "Layanan Sosial",
    locationText: "Jl. Tambaklorok, Kel. Tanjung Mas",
    agencyId: "demo-ag-dinsos",
    priority: "HIGH",
    status: "IN_PROGRESS",
    urgencyScore: 85,
    keywords: ["bantuan darurat"],
    createdAgoMs: 19 * HOUR_MS,
    slaMinutes: 1440,
    hasEvidence: true,
  },
  {
    title: "Zebra cross pudar di depan SD Negeri 02",
    description: "Marka penyeberangan anak sekolah nyaris tidak terlihat.",
    category: "Lalu Lintas & Penerangan",
    locationText: "Jl. Sriwijaya, Kel. Wonodri",
    agencyId: "demo-ag-dishub",
    priority: "LOW",
    status: "ACCEPTED",
    urgencyScore: 42,
    keywords: [],
    createdAgoMs: 2.2 * DAY_MS,
    slaMinutes: 10080,
  },
  {
    title: "Drainase tersumbat di perumahan warga",
    description: "Air meluap ke jalan setiap kali hujan turun lebih dari 30 menit.",
    category: "Jalan & Infrastruktur",
    locationText: "Jl. Fatmawati, Kel. Pedurungan Kidul",
    agencyId: "demo-ag-dpu",
    priority: "HIGH",
    status: "NEW",
    urgencyScore: 82,
    keywords: ["drainase tersumbat"],
    createdAgoMs: 4 * HOUR_MS,
    slaMinutes: 1440,
  },
  {
    title: "Dahan pohon patah menggantung di atas kabel",
    description: "Berpotensi memutus kabel dan menimpa pengendara.",
    category: "Lingkungan & Kebersihan",
    locationText: "Jl. Diponegoro, Kel. Lempongsari",
    agencyId: "demo-ag-dlh",
    priority: "HIGH",
    status: "COMPLETED",
    urgencyScore: 76,
    keywords: ["pohon tumbang"],
    createdAgoMs: 3.2 * DAY_MS,
    slaMinutes: 1440,
    completedAgoMs: 2.8 * DAY_MS,
  },
  {
    title: "Parkir liar di bahu jalan zona larangan",
    description: "Menyebabkan penyempitan jalan pada jam pulang kerja.",
    category: "Ketertiban Umum",
    locationText: "Jl. Gajahmada, Kel. Bangunharjo",
    agencyId: "demo-ag-satpol",
    priority: "MEDIUM",
    status: "ACCEPTED",
    urgencyScore: 55,
    keywords: [],
    createdAgoMs: 1.5 * DAY_MS,
    slaMinutes: 4320,
    isAnonymous: true,
  },
  {
    title: "Pendataan warga rentan belum masuk daftar bantuan",
    description: "Warga lansia sebatang kara memerlukan verifikasi DTKS.",
    category: "Layanan Sosial",
    locationText: "Jl. Citarum, Kel. Bugangan",
    agencyId: "demo-ag-dinsos",
    priority: "MEDIUM",
    status: "COMPLETED",
    urgencyScore: 60,
    keywords: [],
    createdAgoMs: 6 * DAY_MS,
    slaMinutes: 4320,
    completedAgoMs: 4 * DAY_MS,
  },
  {
    title: "Cermin cembung tikungan pecah tidak berfungsi",
    description: "Pengendara dari gang tidak dapat melihat kendaraan dari arah utama.",
    category: "Lalu Lintas & Penerangan",
    locationText: "Jl. Pawiyatan Luhur, Kel. Bendan Duwur",
    agencyId: "demo-ag-dishub",
    priority: "MEDIUM",
    status: "COMPLETED",
    urgencyScore: 59,
    keywords: [],
    createdAgoMs: 5 * DAY_MS,
    slaMinutes: 4320,
    completedAgoMs: 3.5 * DAY_MS,
  },
  {
    title: "Aspal bergelombang di jalur bus rapid transit",
    description: "Berbahaya bagi pesepeda motor dan penumpang bus.",
    category: "Jalan & Infrastruktur",
    locationText: "Jl. Jend. Sudirman, Kel. Cabean",
    agencyId: "demo-ag-dpu",
    priority: "MEDIUM",
    status: "COMPLETED",
    urgencyScore: 61,
    keywords: [],
    createdAgoMs: 6.2 * DAY_MS,
    slaMinutes: 4320,
    completedAgoMs: 2.5 * DAY_MS, // completed late
  },
  {
    title: "Bak sampah umum rusak di taman kota",
    description: "Sampah berserakan karena penutup bak sudah lepas.",
    category: "Lingkungan & Kebersihan",
    locationText: "Jl. Imam Bonjol, Kel. Pendrikan Kidul",
    agencyId: "demo-ag-dlh",
    priority: "LOW",
    status: "NEW",
    urgencyScore: 40,
    keywords: [],
    createdAgoMs: 12 * HOUR_MS,
    slaMinutes: 10080,
  },
  {
    title: "Kios kosong tanpa izin berdiri di atas saluran air",
    description: "Menghambat petugas saat membersihkan drainase.",
    category: "Ketertiban Umum",
    locationText: "Jl. Wolter Monginsidi, Kel. Bangetayu",
    agencyId: "demo-ag-satpol",
    priority: "MEDIUM",
    status: "IN_PROGRESS",
    urgencyScore: 58,
    keywords: [],
    createdAgoMs: 2 * DAY_MS,
    slaMinutes: 4320,
    transferCount: 1,
  },
  {
    title: "Permohonan alat bantu dengar warga kurang mampu",
    description: "Sudah melampirkan surat keterangan kelurahan setempat.",
    category: "Layanan Sosial",
    locationText: "Jl. Kedungmundu, Kel. Tandang",
    agencyId: "demo-ag-dinsos",
    priority: "LOW",
    status: "ACCEPTED",
    urgencyScore: 44,
    keywords: [],
    createdAgoMs: 2.5 * DAY_MS,
    slaMinutes: 10080,
  },
  {
    title: "Lampu jalan mati di persimpangan kampung",
    description: "Dua titik PJU berkedip lalu mati total sejak semalam.",
    category: "Lalu Lintas & Penerangan",
    locationText: "Jl. Medoho, Kel. Siwalan",
    agencyId: "demo-ag-dishub",
    priority: "MEDIUM",
    status: "COMPLETED",
    urgencyScore: 64,
    keywords: ["lampu jalan mati"],
    createdAgoMs: 3.8 * DAY_MS,
    slaMinutes: 4320,
    completedAgoMs: 1.8 * DAY_MS,
  },
  {
    title: "Penutup manhole drainase hilang di tengah jalan",
    description: "Lubang terbuka membahayakan kendaraan di malam hari.",
    category: "Jalan & Infrastruktur",
    locationText: "Jl. MT Haryono, Kel. Jagalan",
    agencyId: "demo-ag-dpu",
    priority: "EMERGENCY",
    status: "COMPLETED",
    urgencyScore: 92,
    keywords: ["drainase"],
    createdAgoMs: 26 * HOUR_MS,
    slaMinutes: 240,
    completedAgoMs: 23 * HOUR_MS, // 3h -> ontime
    hasEvidence: true,
  },
  {
    title: "Pembakaran sampah terbuka di lahan kosong",
    description: "Asap pekat masuk ke permukiman padat penduduk.",
    category: "Lingkungan & Kebersihan",
    locationText: "Jl. Pamularsih, Kel. Bongsari",
    agencyId: "demo-ag-dlh",
    priority: "MEDIUM",
    status: "COMPLETED",
    urgencyScore: 63,
    keywords: [],
    createdAgoMs: 4 * DAY_MS,
    slaMinutes: 4320,
    completedAgoMs: 2.2 * DAY_MS,
  },
  {
    title: "Gangguan kebisingan bengkel melewati jam malam",
    description: "Warga memohon penertiban sesuai peraturan daerah.",
    category: "Ketertiban Umum",
    locationText: "Jl. Supriyadi, Kel. Kalicari",
    agencyId: "demo-ag-satpol",
    priority: "LOW",
    status: "REJECTED",
    urgencyScore: 38,
    keywords: [],
    createdAgoMs: 5 * DAY_MS,
    slaMinutes: 10080,
  },
  {
    title: "Penyaluran selimut dan logistik posko darurat",
    description: "Posko pengungsian sementara kekurangan perlengkapan tidur.",
    category: "Layanan Sosial",
    locationText: "Jl. Kaligawe, Kel. Terboyo",
    agencyId: "demo-ag-dinsos",
    priority: "HIGH",
    status: "COMPLETED",
    urgencyScore: 84,
    keywords: ["bantuan darurat"],
    createdAgoMs: 2.6 * DAY_MS,
    slaMinutes: 1440,
    completedAgoMs: 2.1 * DAY_MS,
    hasEvidence: true,
  },
  {
    title: "Papan informasi rute bus kota rusak terkena angin",
    description: "Jadwal dan peta halte tidak terbaca oleh penumpang.",
    category: "Lalu Lintas & Penerangan",
    locationText: "Jl. Pemuda, Kel. Pandansari",
    agencyId: "demo-ag-dishub",
    priority: "LOW",
    status: "NEW",
    urgencyScore: 40,
    keywords: [],
    createdAgoMs: 8 * HOUR_MS,
    slaMinutes: 10080,
  },
];

export function buildDemoDataset(nowMs: number = Date.now()): DemoDataset {
  const tickets: DemoTicket[] = [];
  const auditLogs: DemoAuditRecord[] = [];

  DEMO_SPECS.forEach((spec, idx) => {
    const num = String(idx + 1).padStart(3, "0");
    const ticketId = `00000000-0000-4000-8000-000000000${num}`;
    const trackingCode = `DEMO-2026-${num}`;
    const createdAtMs = nowMs - spec.createdAgoMs;
    const createdAt = new Date(createdAtMs).toISOString();
    const slaDeadline = new Date(
      createdAtMs + spec.slaMinutes * MIN_MS,
    ).toISOString();
    const completedAt =
      spec.status === "COMPLETED" && spec.completedAgoMs !== undefined
        ? new Date(nowMs - spec.completedAgoMs).toISOString()
        : null;

    const events: DemoTicketEvent[] = [];
    const pushEvent = (
      eventType: string,
      actorId: string | null,
      actorName: string,
      publicNote: string | null,
      internalNote: string | null,
      eventMs: number,
      payloadExtra: Record<string, unknown> = {},
    ) => {
      const seq = events.length + 1;
      const eventIso = new Date(eventMs).toISOString();
      events.push({
        id: `demo-evt-${num}-${seq}`,
        sequenceNumber: seq,
        eventType,
        actorId,
        actorName,
        publicNote,
        internalNote,
        createdAt: eventIso,
      });

      const prevHash =
        seq === 1
          ? DEMO_GENESIS_HASH
          : auditLogs[auditLogs.length - 1].currentHash;
      const payload: Record<string, unknown> = {
        trackingCode,
        sequence: seq,
        eventType,
        ...payloadExtra,
      };
      const currentHash = computeDemoAuditHash({
        ticketId,
        actorId,
        prevHash,
        sequenceNumber: seq,
        eventType,
        payload,
        createdAt: eventIso,
      });

      const tamperedPayload =
        spec.tamperTestCase && seq === 2
          ? {
              ...payload,
              _tamper_simulation: "Status diubah manual tanpa hash ulang",
            }
          : payload;

      auditLogs.push({
        id: `demo-aud-${num}-${seq}`,
        ticketId,
        sequenceNumber: seq,
        eventType,
        payload: tamperedPayload,
        actorId,
        prevHash,
        currentHash,
        createdAt: eventIso,
      });
    };

    pushEvent(
      "TICKET_CREATED",
      null,
      spec.isAnonymous ? "Pelapor Anonim" : "Pelapor Publik",
      "Laporan diterima oleh sistem Smart Triage.",
      null,
      createdAtMs,
      { category: spec.category, priority: spec.priority },
    );

    const officerId = `00000000-0000-4000-9000-000000000${num}`;
    if (spec.status !== "NEW") {
      pushEvent(
        "TICKET_RECEIVED",
        officerId,
        "Petugas Instansi",
        "Laporan diterima dan diverifikasi oleh petugas.",
        "Pemeriksaan awal jadwal tim lapangan.",
        createdAtMs + 25 * MIN_MS,
        { status: "ACCEPTED" },
      );
    }

    if ((spec.transferCount ?? 0) > 0) {
      pushEvent(
        "TRANSFERRED",
        officerId,
        "Petugas Instansi",
        "Dialihkan ke instansi teknis terkait tanpa reset SLA.",
        "Koordinasi lintas dinas.",
        createdAtMs + 45 * MIN_MS,
        { toAgencyId: spec.agencyId },
      );
    }

    if (spec.status === "IN_PROGRESS" || spec.status === "COMPLETED") {
      pushEvent(
        "STATUS_CHANGED",
        officerId,
        "Petugas Instansi",
        "Tim lapangan sedang menangani laporan di lokasi.",
        "Peralatan lapangan sudah diterjunkan.",
        createdAtMs + 90 * MIN_MS,
        { status: "IN_PROGRESS" },
      );
    }

    if (spec.isEscalated) {
      pushEvent(
        "SLA_ESCALATED",
        null,
        "Sistem SLA",
        "Tiket melewati batas SLA dan dieskalasi ke Administrator.",
        null,
        createdAtMs + spec.slaMinutes * MIN_MS + 5 * MIN_MS,
        { escalated: true },
      );
    }

    if (spec.status === "COMPLETED" && completedAt) {
      pushEvent(
        "COMPLETED",
        officerId,
        "Petugas Instansi",
        "Penanganan selesai dan bukti penyelesaian telah diunggah.",
        "Verifikasi akhir lapangan selesai.",
        Date.parse(completedAt),
        { status: "COMPLETED" },
      );
    }

    if (spec.status === "REJECTED") {
      pushEvent(
        "REJECTED",
        officerId,
        "Petugas Instansi",
        "Laporan ditolak karena duplikasi atau di luar kewenangan operasional.",
        "Sudah tercatat pada program kerja terpisah.",
        createdAtMs + 2 * HOUR_MS,
        { status: "REJECTED" },
      );
    }

    const updatedAt = events[events.length - 1]?.createdAt ?? createdAt;

    tickets.push({
      id: ticketId,
      trackingCode,
      title: spec.title,
      description: spec.description,
      category: spec.category,
      locationText: spec.locationText,
      priority: spec.priority,
      status: spec.status,
      urgencyScore: spec.urgencyScore,
      triageReason:
        spec.keywords.length > 0
          ? `Cocok dengan kata kunci aturan: ${spec.keywords.join(", ")}.`
          : `Klasifikasi default kategori ${spec.category}.`,
      matchedKeywords: spec.keywords,
      agencyId: spec.agencyId,
      isAnonymous: Boolean(spec.isAnonymous),
      hasEvidence: Boolean(spec.hasEvidence),
      slaDurationMinutes: spec.slaMinutes,
      slaDeadline,
      isEscalated: Boolean(spec.isEscalated),
      escalationReason: spec.isEscalated
        ? "Melewati batas waktu SLA aktif."
        : null,
      transferCount: spec.transferCount ?? 0,
      supportCount: 2 + ((idx * 3) % 15),
      createdAt,
      updatedAt,
      completedAt,
      events,
      tamperTestCase: Boolean(spec.tamperTestCase),
    });
  });

  return {
    generatedAtMs: nowMs,
    agencies: DEMO_AGENCIES,
    tickets,
    auditLogs,
  };
}
