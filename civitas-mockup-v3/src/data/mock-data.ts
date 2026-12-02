import type {
  Agency,
  AuditLogEntry,
  StaffUser,
  Ticket,
  TicketPriority,
  TicketStatus,
  TriageRule,
} from "@/types/civitas";

const NOW = Date.now();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const isoOffset = (msOffset: number) => new Date(NOW + msOffset).toISOString();

export const INITIAL_AGENCIES: Agency[] = [
  {
    id: "ag-dishub",
    code: "DISHUB",
    name: "Dinas Perhubungan",
    shortName: "Dishub",
    description:
      "Pengelolaan lalu lintas, rambu jalan, penerangan jalan umum (PJU), dan keselamatan transportasi.",
    isActive: true,
    createdAt: "2026-01-10T08:00:00.000Z",
  },
  {
    id: "ag-pu",
    code: "DPU",
    name: "Dinas Pekerjaan Umum",
    shortName: "Dinas PU",
    description:
      "Perbaikan jalan berlubang, jembatan, trotoar, drainase kota, dan infrastruktur publik.",
    isActive: true,
    createdAt: "2026-01-10T08:00:00.000Z",
  },
  {
    id: "ag-dlh",
    code: "DLH",
    name: "Dinas Lingkungan Hidup",
    shortName: "DLH",
    description:
      "Penanganan sampah liar, pencemaran saluran air, pohon tumbang, dan ruang terbuka hijau.",
    isActive: true,
    createdAt: "2026-01-10T08:00:00.000Z",
  },
  {
    id: "ag-satpol",
    code: "SATPOL",
    name: "Satpol PP",
    shortName: "Satpol PP",
    description:
      "Penegakan ketertiban umum, penertiban bangunan liar, dan gangguan ketenteraman warga.",
    isActive: true,
    createdAt: "2026-01-10T08:00:00.000Z",
  },
  {
    id: "ag-dinsos",
    code: "DINSOS",
    name: "Dinas Sosial",
    shortName: "Dinsos",
    description:
      "Penanganan warga rentan, bantuan sosial darurat, dan layanan kesejahteraan masyarakat.",
    isActive: true,
    createdAt: "2026-01-10T08:00:00.000Z",
  },
];

export const INITIAL_USERS: StaffUser[] = [
  {
    id: "usr-admin-1",
    name: "Nadia Kusuma",
    email: "nadia.admin@civitas.go.id",
    role: "ADMIN",
    agencyId: null,
    isActive: true,
    lastActiveAt: isoOffset(-12 * MIN),
    avatarInitials: "NK",
  },
  {
    id: "usr-admin-2",
    name: "Bagas Pratama",
    email: "bagas.admin@civitas.go.id",
    role: "ADMIN",
    agencyId: null,
    isActive: true,
    lastActiveAt: isoOffset(-3 * HOUR),
    avatarInitials: "BP",
  },
  {
    id: "usr-off-1",
    name: "Rizky Darmawan",
    email: "rizky.dishub@civitas.go.id",
    role: "OFFICER",
    agencyId: "ag-dishub",
    isActive: true,
    lastActiveAt: isoOffset(-18 * MIN),
    avatarInitials: "RD",
  },
  {
    id: "usr-off-2",
    name: "Siti Rahmawati",
    email: "siti.pu@civitas.go.id",
    role: "OFFICER",
    agencyId: "ag-pu",
    isActive: true,
    lastActiveAt: isoOffset(-45 * MIN),
    avatarInitials: "SR",
  },
  {
    id: "usr-off-3",
    name: "Hendri Wijaya",
    email: "hendri.dlh@civitas.go.id",
    role: "OFFICER",
    agencyId: "ag-dlh",
    isActive: true,
    lastActiveAt: isoOffset(-2 * HOUR),
    avatarInitials: "HW",
  },
  {
    id: "usr-off-4",
    name: "Dewi Lestari",
    email: "dewi.satpol@civitas.go.id",
    role: "OFFICER",
    agencyId: "ag-satpol",
    isActive: true,
    lastActiveAt: isoOffset(-5 * HOUR),
    avatarInitials: "DL",
  },
  {
    id: "usr-off-5",
    name: "Arif Budiman",
    email: "arif.dinsos@civitas.go.id",
    role: "OFFICER",
    agencyId: "ag-dinsos",
    isActive: true,
    lastActiveAt: isoOffset(-1 * DAY),
    avatarInitials: "AB",
  },
  {
    id: "usr-off-6",
    name: "Taufik Hidayat",
    email: "taufik.pu@civitas.go.id",
    role: "OFFICER",
    agencyId: "ag-pu",
    isActive: false,
    lastActiveAt: isoOffset(-9 * DAY),
    avatarInitials: "TH",
  },
];

export const INITIAL_TRIAGE_RULES: TriageRule[] = [
  {
    id: "rule-1",
    keyword: "kabel putus",
    category: "Lalu Lintas & Penerangan",
    agencyId: "ag-dishub",
    priority: "EMERGENCY",
    urgencyScore: 96,
    slaMinutes: 4 * 60,
    isActive: true,
  },
  {
    id: "rule-2",
    keyword: "lampu lalu lintas mati",
    category: "Lalu Lintas & Penerangan",
    agencyId: "ag-dishub",
    priority: "EMERGENCY",
    urgencyScore: 94,
    slaMinutes: 4 * 60,
    isActive: true,
  },
  {
    id: "rule-3",
    keyword: "jalan amblas",
    category: "Jalan & Infrastruktur",
    agencyId: "ag-pu",
    priority: "EMERGENCY",
    urgencyScore: 95,
    slaMinutes: 4 * 60,
    isActive: true,
  },
  {
    id: "rule-4",
    keyword: "pohon tumbang",
    category: "Lingkungan & Kebersihan",
    agencyId: "ag-dlh",
    priority: "HIGH",
    urgencyScore: 88,
    slaMinutes: 24 * 60,
    isActive: true,
  },
  {
    id: "rule-5",
    keyword: "jalan berlubang",
    category: "Jalan & Infrastruktur",
    agencyId: "ag-pu",
    priority: "HIGH",
    urgencyScore: 78,
    slaMinutes: 24 * 60,
    isActive: true,
  },
  {
    id: "rule-6",
    keyword: "drainase tersumbat",
    category: "Jalan & Infrastruktur",
    agencyId: "ag-pu",
    priority: "HIGH",
    urgencyScore: 82,
    slaMinutes: 24 * 60,
    isActive: true,
  },
  {
    id: "rule-7",
    keyword: "sampah menumpuk",
    category: "Lingkungan & Kebersihan",
    agencyId: "ag-dlh",
    priority: "MEDIUM",
    urgencyScore: 65,
    slaMinutes: 3 * 24 * 60,
    isActive: true,
  },
  {
    id: "rule-8",
    keyword: "lampu jalan mati",
    category: "Lalu Lintas & Penerangan",
    agencyId: "ag-dishub",
    priority: "MEDIUM",
    urgencyScore: 64,
    slaMinutes: 3 * 24 * 60,
    isActive: true,
  },
  {
    id: "rule-9",
    keyword: "trotoar",
    category: "Ketertiban Umum",
    agencyId: "ag-satpol",
    priority: "MEDIUM",
    urgencyScore: 58,
    slaMinutes: 3 * 24 * 60,
    isActive: true,
  },
  {
    id: "rule-10",
    keyword: "bantuan darurat",
    category: "Layanan Sosial",
    agencyId: "ag-dinsos",
    priority: "HIGH",
    urgencyScore: 85,
    slaMinutes: 24 * 60,
    isActive: true,
  },
];

interface SeedTicketInput {
  num: number;
  title: string;
  description: string;
  category: string;
  location: string;
  kelurahan: string;
  rtRw: string;
  priority: TicketPriority;
  status: TicketStatus;
  urgencyScore: number;
  triageReason: string;
  matchedKeywords: string[];
  agencyId: string;
  isAnonymous: boolean;
  reporterName: string | null;
  reporterContact: string | null;
  createdOffsetMs: number;
  slaMinutes: number;
  completedOffsetMs?: number;
  isEscalated?: boolean;
  escalationReason?: string;
  transferCount?: number;
  supportCount: number;
  hasReportEvidence?: boolean;
  hasCompletionEvidence?: boolean;
  publicNote?: string;
  internalNote?: string;
}

function buildTicket(s: SeedTicketInput): Ticket {
  const id = `tkt-${String(s.num).padStart(3, "0")}`;
  const trackingCode = `CIV-2026-${String(s.num).padStart(3, "0")}`;
  const createdAt = isoOffset(s.createdOffsetMs);
  const slaDeadline = isoOffset(s.createdOffsetMs + s.slaMinutes * MIN);
  const completedAt =
    s.completedOffsetMs !== undefined ? isoOffset(s.completedOffsetMs) : null;
  const updatedAt = completedAt ?? isoOffset(s.createdOffsetMs + 30 * MIN);

  const evidence = [];
  if (s.hasReportEvidence) {
    evidence.push({
      id: `ev-${s.num}-1`,
      fileName: `bukti-laporan-${s.num}.jpg`,
      mimeType: "image/jpeg",
      fileSizeKb: 420 + s.num * 17,
      uploadedAt: createdAt,
      kind: "REPORT" as const,
      uploadedBy: s.isAnonymous ? "Pelapor Anonim" : (s.reporterName ?? "Warga"),
      previewLabel: `Foto lokasi: ${s.location}`,
    });
  }
  if (s.hasCompletionEvidence && completedAt) {
    evidence.push({
      id: `ev-${s.num}-2`,
      fileName: `bukti-selesai-${s.num}.jpg`,
      mimeType: "image/jpeg",
      fileSizeKb: 380 + s.num * 13,
      uploadedAt: completedAt,
      kind: "COMPLETION" as const,
      uploadedBy: "Petugas Lapangan",
      previewLabel: `Dokumentasi penyelesaian ${trackingCode}`,
    });
  }

  const events: Ticket["events"] = [
    {
      id: `evt-${s.num}-1`,
      ticketId: id,
      eventType: "TICKET_CREATED",
      actorName: s.isAnonymous ? "Warga (Anonim)" : (s.reporterName ?? "Warga"),
      actorRole: "CITIZEN",
      publicNote: `Laporan masuk dan diklasifikasikan ke kategori ${s.category}.`,
      internalNote: null,
      createdAt,
    },
  ];

  if (s.status !== "NEW") {
    events.push({
      id: `evt-${s.num}-2`,
      ticketId: id,
      eventType: "TICKET_RECEIVED",
      actorName: "Petugas Instansi",
      actorRole: "OFFICER",
      publicNote: "Laporan diterima oleh petugas dan masuk antrean verifikasi.",
      internalNote: s.internalNote ?? "Verifikasi awal sesuai wilayah kerja.",
      createdAt: isoOffset(s.createdOffsetMs + 25 * MIN),
    });
  }

  const transfers: Ticket["transfers"] = [];
  if ((s.transferCount ?? 0) > 0) {
    const prevAgency = s.agencyId === "ag-pu" ? "ag-dishub" : "ag-pu";
    transfers.push({
      id: `tr-${s.num}-1`,
      fromAgencyId: prevAgency,
      toAgencyId: s.agencyId,
      reason:
        "Objek pengaduan berada di bawah kewenangan teknis instansi tujuan.",
      note: "Diteruskan tanpa reset SLA.",
      transferredBy: "Petugas Verifikasi",
      createdAt: isoOffset(s.createdOffsetMs + 45 * MIN),
    });
    events.push({
      id: `evt-${s.num}-tr`,
      ticketId: id,
      eventType: "TRANSFERRED",
      actorName: "Petugas Verifikasi",
      actorRole: "OFFICER",
      publicNote:
        "Laporan dialihkan ke instansi teknis berwenang (SLA tetap berjalan).",
      internalNote: "Koordinasi lintas instansi sudah dikonfirmasi.",
      createdAt: isoOffset(s.createdOffsetMs + 45 * MIN),
    });
  }

  if (s.status === "IN_PROGRESS" || s.status === "COMPLETED") {
    events.push({
      id: `evt-${s.num}-3`,
      ticketId: id,
      eventType: "STATUS_CHANGED",
      actorName: "Petugas Lapangan",
      actorRole: "OFFICER",
      publicNote:
        s.publicNote ?? "Tim teknis sedang melakukan penanganan di lokasi.",
      internalNote: "Penugasan regu lapangan aktif.",
      createdAt: isoOffset(s.createdOffsetMs + 75 * MIN),
    });
  }

  if (s.isEscalated) {
    events.push({
      id: `evt-${s.num}-esc`,
      ticketId: id,
      eventType: "ESCALATED",
      actorName: "SLA Escalation Scheduler",
      actorRole: "SYSTEM",
      publicNote: "Laporan melewati batas SLA dan masuk pengawasan Admin.",
      internalNote: s.escalationReason ?? "Melewati SLA 100% tanpa penyelesaian.",
      createdAt: isoOffset(s.createdOffsetMs + s.slaMinutes * MIN + 5 * MIN),
    });
  }

  if (s.status === "COMPLETED" && completedAt) {
    events.push({
      id: `evt-${s.num}-4`,
      ticketId: id,
      eventType: "COMPLETED",
      actorName: "Petugas Lapangan",
      actorRole: "OFFICER",
      publicNote:
        s.publicNote ??
        "Penanganan telah selesai dilaksanakan dan diverifikasi di lapangan.",
      internalNote: "Dokumentasi penyelesaian terunggah.",
      createdAt: completedAt,
    });
  }

  if (s.status === "REJECTED") {
    events.push({
      id: `evt-${s.num}-rej`,
      ticketId: id,
      eventType: "REJECTED",
      actorName: "Petugas Verifikasi",
      actorRole: "OFFICER",
      publicNote:
        s.publicNote ??
        "Laporan ditolak karena lokasi berada di luar wilayah administrasi layanan.",
      internalNote: "Ditolak setelah verifikasi lokasi.",
      createdAt: updatedAt,
    });
  }

  return {
    id,
    trackingCode,
    title: s.title,
    description: s.description,
    category: s.category,
    location: s.location,
    kelurahan: s.kelurahan,
    rtRw: s.rtRw,
    priority: s.priority,
    status: s.status,
    urgencyScore: s.urgencyScore,
    triageReason: s.triageReason,
    matchedKeywords: s.matchedKeywords,
    agencyId: s.agencyId,
    reporterName: s.isAnonymous ? null : s.reporterName,
    reporterContact: s.isAnonymous ? null : s.reporterContact,
    isAnonymous: s.isAnonymous,
    slaDurationMinutes: s.slaMinutes,
    slaDeadline,
    isEscalated: Boolean(s.isEscalated),
    escalatedAt: s.isEscalated
      ? isoOffset(s.createdOffsetMs + s.slaMinutes * MIN + 5 * MIN)
      : undefined,
    escalationReason: s.escalationReason,
    transferCount: s.transferCount ?? 0,
    supportCount: s.supportCount,
    createdAt,
    updatedAt,
    completedAt,
    evidence,
    events,
    transfers,
  };
}

const RAW_SEEDS: SeedTicketInput[] = [
  {
    num: 1,
    title: "Kabel putus menjuntai di simpang Jl. Pemuda",
    description:
      "Terdapat kabel PJU putus dan menjuntai rendah ke badan jalan di simpang empat Jl. Pemuda, sangat membahayakan pengendara motor.",
    category: "Lalu Lintas & Penerangan",
    location: "Simpang Empat Jl. Pemuda No. 42",
    kelurahan: "Sekayu",
    rtRw: "02/04",
    priority: "EMERGENCY",
    status: "IN_PROGRESS",
    urgencyScore: 96,
    triageReason: 'Terdeteksi kata kunci "kabel putus" dengan prioritas darurat.',
    matchedKeywords: ["kabel putus"],
    agencyId: "ag-dishub",
    isAnonymous: false,
    reporterName: "Budi Santoso",
    reporterContact: "0812-3456-7890",
    createdOffsetMs: -3.4 * HOUR, // ~85% of 4h SLA -> WARNING
    slaMinutes: 4 * 60,
    supportCount: 19,
    hasReportEvidence: true,
    publicNote: "Regu teknisi PJU sedang menuju titik lokasi dengan mobil tangga.",
  },
  {
    num: 2,
    title: "Lampu lalu lintas mati total di perempatan Kalibanteng",
    description:
      "Seluruh lampu merah di perempatan Kalibanteng mati sejak pagi dan menyebabkan kemacetan panjang dari tiga arah.",
    category: "Lalu Lintas & Penerangan",
    location: "Perempatan Kalibanteng",
    kelurahan: "Kalibanteng Kulon",
    rtRw: "01/02",
    priority: "EMERGENCY",
    status: "ACCEPTED",
    urgencyScore: 94,
    triageReason: 'Terdeteksi kata kunci "lampu lalu lintas mati".',
    matchedKeywords: ["lampu lalu lintas mati"],
    agencyId: "ag-dishub",
    isAnonymous: true,
    reporterName: null,
    reporterContact: null,
    createdOffsetMs: -5.2 * HOUR, // Overdue for 4h SLA
    slaMinutes: 4 * 60,
    isEscalated: true,
    escalationReason: "Melewati batas SLA Darurat 4 jam; belum selesai ditangani.",
    supportCount: 34,
    hasReportEvidence: true,
  },
  {
    num: 3,
    title: "Jalan amblas sedalam 40 cm di Jl. Majapahit",
    description:
      "Aspal jalan amblas di lajur kiri arah timur depan pasar, berisiko menyebabkan kecelakaan kendaraan roda dua.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Majapahit KM 4 depan Pasar Gayamsari",
    kelurahan: "Gayamsari",
    rtRw: "05/03",
    priority: "EMERGENCY",
    status: "IN_PROGRESS",
    urgencyScore: 95,
    triageReason: 'Terdeteksi kata kunci "jalan amblas".',
    matchedKeywords: ["jalan amblas"],
    agencyId: "ag-pu",
    isAnonymous: false,
    reporterName: "Rina Wulandari",
    reporterContact: "rina.w@example.com",
    createdOffsetMs: -1.5 * HOUR, // Safe 37%
    slaMinutes: 4 * 60,
    supportCount: 27,
    hasReportEvidence: true,
  },
  {
    num: 4,
    title: "Jalan berlubang cukup dalam di Jl. Pandanaran",
    description:
      "Beberapa lubang berdiameter 50 cm muncul setelah hujan deras di Jl. Pandanaran dekat halte bus.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Pandanaran depan Halte Taman",
    kelurahan: "Mugassari",
    rtRw: "03/01",
    priority: "HIGH",
    status: "IN_PROGRESS",
    urgencyScore: 78,
    triageReason: 'Terdeteksi kata kunci "jalan berlubang".',
    matchedKeywords: ["jalan berlubang"],
    agencyId: "ag-pu",
    isAnonymous: false,
    reporterName: "Dedi Kurniawan",
    reporterContact: "0813-9988-1122",
    createdOffsetMs: -19 * HOUR, // ~79% of 24h -> WARNING
    slaMinutes: 24 * 60,
    supportCount: 15,
    hasReportEvidence: true,
  },
  {
    num: 5,
    title: "Jalan berlubang di depan SMP Negeri 3",
    description:
      "Kondisi aspal rusak dan berlubang di area penyeberangan siswa Jl. Pandanaran.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Pandanaran No. 18",
    kelurahan: "Mugassari",
    rtRw: "04/01",
    priority: "HIGH",
    status: "NEW",
    urgencyScore: 78,
    triageReason: 'Terdeteksi kata kunci "jalan berlubang".',
    matchedKeywords: ["jalan berlubang"],
    agencyId: "ag-pu",
    isAnonymous: false,
    reporterName: "Ahmad Fauzi",
    reporterContact: "0856-1122-3344",
    createdOffsetMs: -4 * HOUR,
    slaMinutes: 24 * 60,
    supportCount: 9,
  },
  {
    num: 6,
    title: "Pohon tumbang menutup sebagian badan jalan Jl. Sisingamangaraja",
    description:
      "Dahan besar pohon angsana tumbang akibat angin kencang dan menutup satu lajur jalan.",
    category: "Lingkungan & Kebersihan",
    location: "Jl. Sisingamangaraja KM 2",
    kelurahan: "Kaliwiru",
    rtRw: "02/06",
    priority: "HIGH",
    status: "COMPLETED",
    urgencyScore: 88,
    triageReason: 'Terdeteksi kata kunci "pohon tumbang".',
    matchedKeywords: ["pohon tumbang"],
    agencyId: "ag-dlh",
    isAnonymous: false,
    reporterName: "Larasati",
    reporterContact: "0818-2233-4455",
    createdOffsetMs: -30 * HOUR,
    slaMinutes: 24 * 60,
    completedOffsetMs: -22 * HOUR, // Completed in 8h (on time)
    supportCount: 12,
    hasReportEvidence: true,
    hasCompletionEvidence: true,
    publicNote: "Batang dan dahan pohon sudah dipotong dan dibersihkan oleh tim DLH.",
  },
  {
    num: 7,
    title: "Sampah menumpuk di TPS liar Jl. Kokrosono",
    description:
      "Tumpukan sampah rumah tangga belum terangkut selama 4 hari dan menimbulkan bau menyengat.",
    category: "Lingkungan & Kebersihan",
    location: "Jl. Kokrosono sisi rel",
    kelurahan: "Panggung Lor",
    rtRw: "07/02",
    priority: "MEDIUM",
    status: "IN_PROGRESS",
    urgencyScore: 65,
    triageReason: 'Terdeteksi kata kunci "sampah menumpuk".',
    matchedKeywords: ["sampah menumpuk"],
    agencyId: "ag-dlh",
    isAnonymous: true,
    reporterName: null,
    reporterContact: null,
    createdOffsetMs: -2.6 * DAY, // 86% of 3d -> WARNING
    slaMinutes: 3 * 24 * 60,
    supportCount: 22,
    hasReportEvidence: true,
  },
  {
    num: 8,
    title: "Drainase tersumbat menyebabkan genangan saat hujan",
    description:
      "Saluran air di sepanjang Jl. Supriyadi tersumbat sedimen lumpur sehingga air meluap ke jalan.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Supriyadi No. 88",
    kelurahan: "Kalicari",
    rtRw: "03/05",
    priority: "HIGH",
    status: "ACCEPTED",
    urgencyScore: 82,
    triageReason: 'Terdeteksi kata kunci "drainase tersumbat".',
    matchedKeywords: ["drainase tersumbat"],
    agencyId: "ag-pu",
    isAnonymous: false,
    reporterName: "Hendra Gunawan",
    reporterContact: "0812-7766-5544",
    createdOffsetMs: -28 * HOUR, // Overdue 24h SLA
    slaMinutes: 24 * 60,
    isEscalated: true,
    escalationReason: "Melewati batas SLA Tinggi 24 jam.",
    transferCount: 1,
    supportCount: 16,
  },
  {
    num: 9,
    title: "Trotoar digunakan lapak permanen di Jl. Agus Salim",
    description:
      "Pejalan kaki terpaksa turun ke badan jalan karena trotoar tertutup lapak dan material kayu.",
    category: "Ketertiban Umum",
    location: "Jl. Agus Salim Blok C",
    kelurahan: "Kauman",
    rtRw: "01/03",
    priority: "MEDIUM",
    status: "NEW",
    urgencyScore: 58,
    triageReason: 'Terdeteksi kata kunci "trotoar".',
    matchedKeywords: ["trotoar"],
    agencyId: "ag-satpol",
    isAnonymous: true,
    reporterName: null,
    reporterContact: null,
    createdOffsetMs: -1.1 * DAY,
    slaMinutes: 3 * 24 * 60,
    supportCount: 11,
  },
  {
    num: 10,
    title: "Permohonan bantuan darurat lansia terlantar di Tlogosari",
    description:
      "Terdapat warga lansia sebatang kara yang membutuhkan bantuan pangan dan rujukan layanan sosial.",
    category: "Layanan Sosial",
    location: "Jl. Tlogosari Raya Gang 5",
    kelurahan: "Tlogosari Kulon",
    rtRw: "08/12",
    priority: "HIGH",
    status: "COMPLETED",
    urgencyScore: 85,
    triageReason: 'Terdeteksi kata kunci "bantuan darurat".',
    matchedKeywords: ["bantuan darurat"],
    agencyId: "ag-dinsos",
    isAnonymous: false,
    reporterName: "Ibu Kartini",
    reporterContact: "0815-4433-2211",
    createdOffsetMs: -2 * DAY,
    slaMinutes: 24 * 60,
    completedOffsetMs: -32 * HOUR, // 16h -> on time
    supportCount: 14,
    hasCompletionEvidence: true,
    publicNote: "Tim Dinsos telah mengunjungi lokasi, menyalurkan bantuan logistik, dan mendaftarkan pendampingan.",
  },
  {
    num: 11,
    title: "Lampu jalan mati di 6 tiang Jl. Dr. Cipto",
    description:
      "Deretan lampu penerangan jalan padam sepanjang 300 meter sejak tiga malam terakhir.",
    category: "Lalu Lintas & Penerangan",
    location: "Jl. Dr. Cipto segmen RS Panti Wilasa",
    kelurahan: "Karangtempel",
    rtRw: "02/02",
    priority: "MEDIUM",
    status: "COMPLETED",
    urgencyScore: 64,
    triageReason: 'Terdeteksi kata kunci "lampu jalan mati".',
    matchedKeywords: ["lampu jalan mati"],
    agencyId: "ag-dishub",
    isAnonymous: false,
    reporterName: "Yusuf Maulana",
    reporterContact: "yusuf@example.com",
    createdOffsetMs: -5 * DAY,
    slaMinutes: 3 * 24 * 60,
    completedOffsetMs: -1.2 * DAY, // 3.8 days -> completed late
    supportCount: 8,
    hasCompletionEvidence: true,
    publicNote: "Penggantian panel relay PJU telah selesai dan seluruh lampu kembali menyala.",
  },
  {
    num: 12,
    title: "Penutup gorong-gorong besi hilang di Jl. Sriwijaya",
    description:
      "Lubang gorong-gorong terbuka di pinggir jalan berpotensi membahayakan pejalan kaki pada malam hari.",
    category: "Jalan & Infrastruktur",
    location: "Jl. Sriwijaya No. 19",
    kelurahan: "Wonodri",
    rtRw: "04/03",
    priority: "HIGH",
    status: "IN_PROGRESS",
    urgencyScore: 80,
    triageReason: "Kategori infrastruktur dengan risiko keselamatan publik.",
    matchedKeywords: [],
    agencyId: "ag-pu",
    isAnonymous: false,
    reporterName: "Fajar Nugroho",
    reporterContact: "0812-3344-9900",
    createdOffsetMs: -10 * HOUR,
    slaMinutes: 24 * 60,
    supportCount: 13,
    hasReportEvidence: true,
  },
  {
    num: 13,
    title: "Penertiban parkir liar di bahu jalan depan stasiun",
    description:
      "Parkir liar memakan satu lajur jalan utama sehingga arus kendaraan tersendat setiap jam sibuk.",
    category: "Ketertiban Umum",
    location: "Jl. Imam Bonjol depan Stasiun",
    kelurahan: "Purwodinatan",
    rtRw: "01/01",
    priority: "MEDIUM",
    status: "ACCEPTED",
    urgencyScore: 62,
    triageReason: "Pengaduan ketertiban umum di area fasilitas publik.",
    matchedKeywords: [],
    agencyId: "ag-satpol",
    isAnonymous: true,
    reporterName: null,
    reporterContact: null,
    createdOffsetMs: -4 * DAY, // Overdue 3d SLA
    slaMinutes: 3 * 24 * 60,
    isEscalated: true,
    escalationReason: "Melewati batas SLA Sedang 3 hari.",
    transferCount: 2,
    supportCount: 29,
  },
  {
    num: 14,
    title: "Kabel putus dan tiang miring di Jl. Brigjen Sudiarto",
    description:
      "Tiang lampu jalan miring setelah tersenggol truk dan kabel jaringan ikut putus.",
    category: "Lalu Lintas & Penerangan",
    location: "Jl. Brigjen Sudiarto KM 6",
    kelurahan: "Pedurungan Tengah",
    rtRw: "06/04",
    priority: "HIGH",
    status: "COMPLETED",
    urgencyScore: 86,
    triageReason: 'Terdeteksi kata kunci "kabel putus".',
    matchedKeywords: ["kabel putus"],
    agencyId: "ag-dishub",
    isAnonymous: false,
    reporterName: "Eko Prasetyo",
    reporterContact: "0817-6655-4433",
    createdOffsetMs: -6 * DAY,
    slaMinutes: 24 * 60,
    completedOffsetMs: -5.3 * DAY,
    supportCount: 17,
    hasReportEvidence: true,
    hasCompletionEvidence: true,
    publicNote: "Tiang diluruskan dan kabel telah disambung kembali.",
  },
  {
    num: 15,
    title: "Pengaduan kebisingan bengkel di luar jam operasional",
    description:
      "Aktivitas bengkel las hingga pukul 23.30 WIB mengganggu waktu istirahat warga sekitar.",
    category: "Ketertiban Umum",
    location: "Jl. Lamper Tengah VII",
    kelurahan: "Lamper Tengah",
    rtRw: "05/07",
    priority: "LOW",
    status: "REJECTED",
    urgencyScore: 42,
    triageReason: "Kategori ketertiban lingkungan prioritas rendah.",
    matchedKeywords: [],
    agencyId: "ag-satpol",
    isAnonymous: false,
    reporterName: "Suryo",
    reporterContact: "0819-0011-2233",
    createdOffsetMs: -8 * DAY,
    slaMinutes: 7 * 24 * 60,
    supportCount: 2,
    publicNote:
      "Laporan ditolak karena mediasi telah diselesaikan di tingkat RT/RW setempat sesuai surat keterangan kelurahan.",
  },
];

// Generate 17 additional realistic tickets (16..32) to reach 32 total tickets
const EXTRA_TITLES: Array<{
  title: string;
  cat: string;
  ag: string;
  prio: TicketPriority;
  st: TicketStatus;
  loc: string;
  kel: string;
  offsetDays: number;
  doneDays?: number;
}> = [
  {
    title: "Marka jalan penyeberangan pudar di depan RSUP",
    cat: "Lalu Lintas & Penerangan",
    ag: "ag-dishub",
    prio: "LOW",
    st: "COMPLETED",
    loc: "Jl. Dr. Sutomo No. 16",
    kel: "Randusari",
    offsetDays: 10,
    doneDays: 6,
  },
  {
    title: "Saluran air berbau menyengat di Gang Kenanga",
    cat: "Lingkungan & Kebersihan",
    ag: "ag-dlh",
    prio: "MEDIUM",
    st: "IN_PROGRESS",
    loc: "Gang Kenanga No. 12",
    kel: "Banyumanik",
    offsetDays: 1.5,
  },
  {
    title: "Rambu dilarang belok roboh di Jl. Ahmad Yani",
    cat: "Lalu Lintas & Penerangan",
    ag: "ag-dishub",
    prio: "MEDIUM",
    st: "COMPLETED",
    loc: "Jl. Ahmad Yani Simpang Lima",
    kel: "Karangkidul",
    offsetDays: 7,
    doneDays: 5,
  },
  {
    title: "Aspal mengelupas di tanjakan Gombel Lama",
    cat: "Jalan & Infrastruktur",
    ag: "ag-pu",
    prio: "HIGH",
    st: "IN_PROGRESS",
    loc: "Jl. Setiabudi Tanjakan Gombel",
    kel: "Ngesrep",
    offsetDays: 0.7,
  },
  {
    title: "Tumpukan ranting bekas pemangkasan belum diangkut",
    cat: "Lingkungan & Kebersihan",
    ag: "ag-dlh",
    prio: "LOW",
    st: "NEW",
    loc: "Jl. Veteran Taman Menteri Supeno",
    kel: "Mugassari",
    offsetDays: 2,
  },
  {
    title: "Pendataan warga terdampak banjir rob Tambaklorok",
    cat: "Layanan Sosial",
    ag: "ag-dinsos",
    prio: "HIGH",
    st: "IN_PROGRESS",
    loc: "Kampung Tambaklorok",
    kel: "Tanjung Mas",
    offsetDays: 0.8,
  },
  {
    title: "Spanduk komersial melintang di tiang PJU Jl. MT Haryono",
    cat: "Ketertiban Umum",
    ag: "ag-satpol",
    prio: "LOW",
    st: "COMPLETED",
    loc: "Jl. MT Haryono No. 210",
    kel: "Jagalan",
    offsetDays: 11,
    doneDays: 8,
  },
  {
    title: "Cermin cembung tikungan pecah di Jl. Kelud Raya",
    cat: "Lalu Lintas & Penerangan",
    ag: "ag-dishub",
    prio: "MEDIUM",
    st: "ACCEPTED",
    loc: "Jl. Kelud Raya Tikungan 2",
    kel: "Petompon",
    offsetDays: 2.3,
  },
  {
    title: "Paving trotoar ambles depan puskesmas",
    cat: "Jalan & Infrastruktur",
    ag: "ag-pu",
    prio: "MEDIUM",
    st: "COMPLETED",
    loc: "Jl. Abdulrahman Saleh No. 5",
    kel: "Manyaran",
    offsetDays: 9,
    doneDays: 7,
  },
  {
    title: "Pengaduan limbah minyak goreng di selokan pasar",
    cat: "Lingkungan & Kebersihan",
    ag: "ag-dlh",
    prio: "HIGH",
    st: "ACCEPTED",
    loc: "Pasar Peterongan Sisi Barat",
    kel: "Peterongan",
    offsetDays: 1.2,
  },
  {
    title: "Penerangan taman bermain anak mati total",
    cat: "Lalu Lintas & Penerangan",
    ag: "ag-dishub",
    prio: "LOW",
    st: "NEW",
    loc: "Taman Tirto Agung",
    kel: "Pedalangan",
    offsetDays: 1.8,
  },
  {
    title: "Permintaan layanan ambulans sosial untuk pasien kronis",
    cat: "Layanan Sosial",
    ag: "ag-dinsos",
    prio: "HIGH",
    st: "COMPLETED",
    loc: "Jl. Sendangmulyo Permai",
    kel: "Sendangmulyo",
    offsetDays: 6,
    doneDays: 5.5,
  },
  {
    title: "Bangunan semi permanen menutup akses selokan",
    cat: "Ketertiban Umum",
    ag: "ag-satpol",
    prio: "MEDIUM",
    st: "IN_PROGRESS",
    loc: "Jl. Kedungmundu Raya",
    kel: "Kedungmundu",
    offsetDays: 2.8,
  },
  {
    title: "Jembatan kayu penyeberangan warga lapuk",
    cat: "Jalan & Infrastruktur",
    ag: "ag-pu",
    prio: "HIGH",
    st: "COMPLETED",
    loc: "Sungai Banjir Kanal Timur Segmen 3",
    kel: "Sawah Besar",
    offsetDays: 12,
    doneDays: 10.5,
  },
  {
    title: "Sampah plastik menyumbat pintu air Kali Semarang",
    cat: "Lingkungan & Kebersihan",
    ag: "ag-dlh",
    prio: "HIGH",
    st: "COMPLETED",
    loc: "Pintu Air Kali Semarang",
    kel: "Bandarharjo",
    offsetDays: 8,
    doneDays: 7.4,
  },
  {
    title: "Usulan bantuan kursi roda untuk warga disabilitas",
    cat: "Layanan Sosial",
    ag: "ag-dinsos",
    prio: "LOW",
    st: "ACCEPTED",
    loc: "Jl. Ngaliyan Indah Blok B",
    kel: "Ngaliyan",
    offsetDays: 3.2,
  },
  {
    title: "Traffic cone rusak berserakan di proyek jalan",
    cat: "Lalu Lintas & Penerangan",
    ag: "ag-dishub",
    prio: "LOW",
    st: "COMPLETED",
    loc: "Jl. Walisongo KM 9",
    kel: "Tugurejo",
    offsetDays: 14,
    doneDays: 11,
  },
];

const EXTRA_SEEDS: SeedTicketInput[] = EXTRA_TITLES.map((item, idx) => {
  const num = 16 + idx;
  const slaMap: Record<TicketPriority, number> = {
    EMERGENCY: 4 * 60,
    HIGH: 24 * 60,
    MEDIUM: 3 * 24 * 60,
    LOW: 7 * 24 * 60,
  };
  const slaMinutes = slaMap[item.prio];
  const isOverdue =
    item.st !== "COMPLETED" &&
    item.st !== "REJECTED" &&
    item.offsetDays * DAY > slaMinutes * MIN;

  return {
    num,
    title: item.title,
    description: `${item.title} di wilayah ${item.loc}, Kelurahan ${item.kel}. Warga mengharapkan penanganan segera sesuai prosedur instansi.`,
    category: item.cat,
    location: item.loc,
    kelurahan: item.kel,
    rtRw: `0${(idx % 7) + 1}/0${(idx % 5) + 1}`,
    priority: item.prio,
    status: item.st,
    urgencyScore:
      item.prio === "HIGH" ? 80 : item.prio === "MEDIUM" ? 60 : 42,
    triageReason: `Klasifikasi otomatis berdasarkan kategori ${item.cat}.`,
    matchedKeywords: [],
    agencyId: item.ag,
    isAnonymous: idx % 3 === 0,
    reporterName: idx % 3 === 0 ? null : `Warga ${item.kel}`,
    reporterContact: idx % 3 === 0 ? null : "0812-0000-1111",
    createdOffsetMs: -item.offsetDays * DAY,
    slaMinutes,
    completedOffsetMs:
      item.doneDays !== undefined ? -item.doneDays * DAY : undefined,
    isEscalated: isOverdue,
    escalationReason: isOverdue
      ? "Melewati batas waktu SLA aktif."
      : undefined,
    supportCount: 2 + ((idx * 3) % 14),
    hasReportEvidence: idx % 2 === 0,
    hasCompletionEvidence: item.st === "COMPLETED",
  };
});

export const INITIAL_TICKETS: Ticket[] = [...RAW_SEEDS, ...EXTRA_SEEDS].map(
  buildTicket,
);

function pseudoSha256(seed: string): string {
  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  return `${part(h1)}${part(h2)}${part(h1 ^ h2)}${part(h1 + h2)}${part(h1 * 3)}${part(h2 * 7)}${part(h1 ^ 0xa5a5)}${part(h2 ^ 0x5a5a)}`;
}

export function buildInitialAuditLogs(tickets: Ticket[]): AuditLogEntry[] {
  const logs: AuditLogEntry[] = [];
  // Build deterministic chains for first 8 tickets + ticket 14 (tampered demo case)
  const targetTickets = tickets.filter((t) =>
    [
      "CIV-2026-001",
      "CIV-2026-002",
      "CIV-2026-003",
      "CIV-2026-006",
      "CIV-2026-008",
      "CIV-2026-010",
      "CIV-2026-014",
    ].includes(t.trackingCode),
  );

  for (const ticket of targetTickets) {
    let prevHash = "0000000000000000000000000000000000000000000000000000000000000000";
    ticket.events.forEach((evt, idx) => {
      const seq = idx + 1;
      const payload = {
        ticketId: ticket.id,
        trackingCode: ticket.trackingCode,
        sequence: seq,
        eventType: evt.eventType,
        actor: evt.actorName,
        timestamp: evt.createdAt,
        status: ticket.status,
      };
      const expectedHash = pseudoSha256(
        `${prevHash}|${seq}|${evt.eventType}|${JSON.stringify(payload)}`,
      );

      // Controlled tamper case on CIV-2026-014 sequence 3
      const isTamperedCase =
        ticket.trackingCode === "CIV-2026-014" && seq === 3;

      const currentHash = isTamperedCase
        ? expectedHash.replace(/^[0-9a-f]{6}/, "bad999")
        : expectedHash;

      logs.push({
        id: `aud-${ticket.trackingCode}-${seq}`,
        ticketId: ticket.id,
        trackingCode: ticket.trackingCode,
        sequenceNumber: seq,
        eventType: evt.eventType,
        actorName: evt.actorName,
        timestamp: evt.createdAt,
        payload: isTamperedCase
          ? { ...payload, noteTampered: "Nominal prioritas diubah manual di luar sistem" }
          : payload,
        prevHash,
        currentHash,
        expectedHash,
        isTampered: isTamperedCase,
      });

      prevHash = currentHash;
    });
  }

  return logs.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );
}
