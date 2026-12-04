import assert from "node:assert/strict";
import {
  buildSafeStoredFileName,
  composeLocationText,
  detectEvidenceMimeFromBytes,
  reportFormSchema,
  sanitizeFileName,
  similarQuerySchema,
  validateEvidenceFile,
} from "../src/lib/validations/report.ts";
import {
  classifyReport,
  computeSlaDeadline,
  generateTrackingCode,
  scoreSimilarTickets,
} from "../src/lib/server/triage.ts";
import {
  GENESIS_HASH,
  canonicalizeJson,
  computeAuditHash,
} from "../src/lib/server/audit.ts";
import {
  checkRateLimit,
  getRateLimitKey,
  getSupportFingerprint,
  getTrustedClientIpFromHeaders,
} from "../src/lib/server/rate-limit.ts";
import { isSameOriginRequest } from "../src/lib/server/origin.ts";
import {
  formatWibDateTime,
  mapPublicTicketEvents,
  maskLocationToKelurahan,
  sanitizeTrackingCodeParam,
} from "../src/lib/public-tracking.ts";
import { getSlaMetrics, type SlaTicketInput } from "../src/lib/sla.ts";
import type { Agency, TriageRule } from "../src/types/database.ts";

// 1. Zod reportFormSchema
const validNamed = reportFormSchema.safeParse({
  title: "Kabel putus di simpang Jl. Pemuda",
  description: "Kabel listrik putus menjuntai ke jalan raya dan membahayakan.",
  category: "Lalu Lintas & Penerangan",
  location: "Jl. Pemuda No. 42",
  kelurahan: "Sekayu",
  rtRw: "02/04",
  isAnonymous: false,
  reporterName: "Budi",
  reporterContact: "08123456789",
});
assert.equal(validNamed.success, true);

const validAnon = reportFormSchema.safeParse({
  title: "Jalan berlubang cukup dalam",
  description: "Lubang aspal berdiameter 50 cm di dekat halte bus.",
  category: "Jalan & Infrastruktur",
  location: "Jl. Pandanaran",
  kelurahan: "Mugassari",
  rtRw: "",
  isAnonymous: true,
  reporterName: "",
  reporterContact: "",
});
assert.equal(validAnon.success, true);

const invalidShort = reportFormSchema.safeParse({
  title: "Rusak",
  description: "Pendek",
  category: "Lainnya",
  location: "Jl",
  kelurahan: "",
  rtRw: "",
  isAnonymous: false,
  reporterName: "",
  reporterContact: "",
});
assert.equal(invalidShort.success, false);

const nullByteInvalid = reportFormSchema.safeParse({
  title: "Kabel putus\0di jalan",
  description: "Kabel listrik putus menjuntai ke jalan raya dan membahayakan.",
  category: "Lalu Lintas & Penerangan",
  location: "Jl. Pemuda No. 42",
  kelurahan: "Sekayu",
  rtRw: "",
  isAnonymous: true,
  reporterName: "",
  reporterContact: "",
});
assert.equal(nullByteInvalid.success, false);

// 2. Evidence validation, magic bytes, & filename sanitization
assert.equal(
  validateEvidenceFile({ name: "foto.jpg", type: "image/jpeg", size: 1024 }),
  null,
);
assert.equal(
  validateEvidenceFile({
    name: "doc.pdf",
    type: "application/pdf",
    size: 4 * 1024 * 1024,
  }),
  null,
);
assert.notEqual(
  validateEvidenceFile({
    name: "script.exe",
    type: "application/x-msdownload",
    size: 512,
  }),
  null,
);
assert.notEqual(
  validateEvidenceFile({ name: "empty.jpg", type: "image/jpeg", size: 0 }),
  null,
);
assert.notEqual(
  validateEvidenceFile({
    name: "huge.png",
    type: "image/png",
    size: 4 * 1024 * 1024 + 1,
  }),
  null,
);

// Magic bytes verification
assert.deepEqual(
  detectEvidenceMimeFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])),
  { mime: "image/jpeg", ext: ".jpg" },
);
assert.deepEqual(
  detectEvidenceMimeFromBytes(
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  ),
  { mime: "image/png", ext: ".png" },
);
assert.deepEqual(
  detectEvidenceMimeFromBytes(
    Buffer.from("RIFF1234WEBP", "ascii"),
  ),
  { mime: "image/webp", ext: ".webp" },
);
assert.deepEqual(
  detectEvidenceMimeFromBytes(Buffer.from("%PDF-1.7\n1 0 obj\n", "latin1")),
  { mime: "application/pdf", ext: ".pdf" },
);
assert.equal(
  detectEvidenceMimeFromBytes(Buffer.from("<html><script>alert(1)</script></html>")),
  null,
);
assert.equal(
  detectEvidenceMimeFromBytes(
    Buffer.from("%PDF-1.7\n/OpenAction /JavaScript (app.alert(1))", "latin1"),
  ),
  null,
);

assert.equal(
  composeLocationText("Jl. Pemuda", "Sekayu", "02/04"),
  "Jl. Pemuda, Kel. Sekayu, RT/RW 02/04",
);
assert.equal(sanitizeFileName("../../evil file?.jpg"), "evil_file_.jpg");
assert.equal(sanitizeFileName(".."), "evidence");
assert.equal(
  buildSafeStoredFileName("xss.html", ".jpg"),
  "xss.jpg",
);

// 3. Server Smart Triage & Deterministic Fallback
const agencies: Agency[] = [
  {
    id: "ag-pu",
    name: "Dinas Pekerjaan Umum",
    code: "DPU",
    description: null,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "ag-dishub",
    name: "Dinas Perhubungan",
    code: "DISHUB",
    description: null,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
];

const rules: TriageRule[] = [
  {
    id: "r2",
    keyword: "lampu jalan",
    category: "Lalu Lintas & Penerangan",
    agency_id: "ag-dishub",
    priority: "MEDIUM",
    urgency_score: 64,
    sla_minutes: 4320,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "r1",
    keyword: "kabel putus",
    category: "Lalu Lintas & Penerangan",
    agency_id: "ag-dishub",
    priority: "EMERGENCY",
    urgency_score: 96,
    sla_minutes: 240,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "r3",
    keyword: "nonaktif",
    category: "Lainnya",
    agency_id: "ag-pu",
    priority: "EMERGENCY",
    urgency_score: 99,
    sla_minutes: 60,
    is_active: false,
    created_at: "2026-01-01T00:00:00Z",
  },
];

const matched = classifyReport({
  title: "Kabel putus di lampu jalan",
  description: "Terjadi kabel putus dan lampu jalan padam (nonaktif).",
  category: "Jalan & Infrastruktur",
  rules,
  agencies,
});
assert.equal(matched.priority, "EMERGENCY");
assert.equal(matched.agencyId, "ag-dishub");
assert.deepEqual(matched.matchedKeywords, ["kabel putus", "lampu jalan"]);

const fallbackOtherA = classifyReport({
  title: "Laporan umum lainnya",
  description: "Permintaan pengecekan fasilitas umum warga.",
  category: "Lainnya",
  rules,
  agencies,
});
const fallbackOtherB = classifyReport({
  title: "Laporan umum lainnya",
  description: "Permintaan pengecekan fasilitas umum warga.",
  category: "Lainnya",
  rules,
  agencies: [...agencies].reverse(),
});
assert.equal(fallbackOtherA.priority, "LOW");
assert.equal(fallbackOtherA.agencyId, fallbackOtherB.agencyId);

// 4. Duplicate / similar report scoring
const similar = scoreSimilarTickets(
  {
    title: "Lubang jalan berbahaya di Pandanaran",
    description: "Aspal berlubang di depan halte Pandanaran.",
    category: "Jalan & Infrastruktur",
    location: "Pandanaran",
  },
  [
    {
      id: "t1",
      tracking_code: "CIV-2026-AAA111",
      title: "Jalan berlubang depan halte Pandanaran",
      description: "Lubang aspal cukup dalam di Pandanaran.",
      category: "Jalan & Infrastruktur",
      location_text: "Jl. Pandanaran",
      status: "IN_PROGRESS",
      priority: "HIGH",
      support_count: 5,
      created_at: "2026-12-01T00:00:00Z",
    },
    {
      id: "t2",
      tracking_code: "CIV-2026-BBB222",
      title: "Jalan berlubang Pandanaran sudah beres",
      description: "Sudah selesai diperbaiki.",
      category: "Jalan & Infrastruktur",
      location_text: "Jl. Pandanaran",
      status: "COMPLETED",
      priority: "HIGH",
      support_count: 10,
      created_at: "2026-11-28T00:00:00Z",
    },
  ],
);
assert.equal(similar.length, 1);
assert.equal(similar[0].trackingCode, "CIV-2026-AAA111");

// 5. Tracking code & SLA deadline (CALENDAR + BUSINESS)
const code = generateTrackingCode(new Date("2026-12-03T00:00:00Z"));
assert.match(code, /^CIV-2026-[A-HJ-NP-Z2-9]{6}$/);

const created = new Date("2026-12-03T02:00:00Z"); // 09:00 WIB Thursday
const calDeadline = computeSlaDeadline(created, 240, "CALENDAR");
assert.equal(calDeadline.toISOString(), "2026-12-03T06:00:00.000Z");

// 16:59:45 WIB Thursday + 1 min -> 08:00:45 WIB Friday (01:00:45 UTC)
const lateThu = new Date("2026-12-03T09:59:45.000Z");
const bizRollover = computeSlaDeadline(lateThu, 1, "BUSINESS");
assert.equal(bizRollover.toISOString(), "2026-12-04T01:00:45.000Z");

// Saturday 10:00 WIB + 60 min -> Monday 09:00 WIB (02:00 UTC)
const saturday = new Date("2026-12-05T03:00:00.000Z");
const bizWeekend = computeSlaDeadline(saturday, 60, "BUSINESS");
assert.equal(bizWeekend.toISOString(), "2026-12-07T02:00:00.000Z");

// 6. Audit hash determinism + TIMESTAMPTZ normalization + ticketId/actorId sensitivity
assert.equal(canonicalizeJson([1, undefined, "a"]), '[1,null,"a"]');

const h1 = computeAuditHash({
  ticketId: "tkt-1",
  actorId: null,
  prevHash: GENESIS_HASH,
  sequenceNumber: 1,
  eventType: "TICKET_CREATED",
  payload: { b: 2, a: 1 },
  createdAt: "2026-12-03T00:00:00.123Z",
});
const hPgReadback = computeAuditHash({
  ticketId: "tkt-1",
  actorId: null,
  prevHash: GENESIS_HASH,
  sequenceNumber: 1,
  eventType: "TICKET_CREATED",
  payload: { a: 1, b: 2 },
  createdAt: "2026-12-03T00:00:00.123+00:00",
});
const hDiffTicket = computeAuditHash({
  ticketId: "tkt-2",
  actorId: null,
  prevHash: GENESIS_HASH,
  sequenceNumber: 1,
  eventType: "TICKET_CREATED",
  payload: { a: 1, b: 2 },
  createdAt: "2026-12-03T00:00:00.123Z",
});
const hDiffActor = computeAuditHash({
  ticketId: "tkt-1",
  actorId: "usr-1",
  prevHash: GENESIS_HASH,
  sequenceNumber: 1,
  eventType: "TICKET_CREATED",
  payload: { a: 1, b: 2 },
  createdAt: "2026-12-03T00:00:00.123Z",
});
assert.equal(h1, hPgReadback);
assert.notEqual(h1, hDiffTicket);
assert.notEqual(h1, hDiffActor);
assert.equal(h1.length, 64);

// 7. Rate limiter & UA-independent IP keying
const reqUa1 = new Request("http://localhost/api/reports", {
  headers: { "x-forwarded-for": "203.0.113.5", "user-agent": "Bot/1" },
});
const reqUa2 = new Request("http://localhost/api/reports", {
  headers: { "x-forwarded-for": "203.0.113.5", "user-agent": "Bot/2" },
});
assert.equal(
  getRateLimitKey("report", reqUa1),
  getRateLimitKey("report", reqUa2),
);
assert.equal(getSupportFingerprint(reqUa1), getSupportFingerprint(reqUa2));

const spoofedProxyHeaders = new Headers({
  "x-vercel-forwarded-for": "198.51.100.1",
  "cf-connecting-ip": "198.51.100.2",
  "x-forwarded-for": "203.0.113.99",
});
assert.equal(
  getTrustedClientIpFromHeaders(spoofedProxyHeaders, { NODE_ENV: "test" }),
  "203.0.113.99",
);
assert.equal(
  getTrustedClientIpFromHeaders(spoofedProxyHeaders, {
    NODE_ENV: "production",
    VERCEL: "1",
  }),
  "198.51.100.1",
);
assert.equal(
  getTrustedClientIpFromHeaders(spoofedProxyHeaders, {
    NODE_ENV: "production",
    TRUST_CLOUDFLARE_PROXY: "true",
  }),
  "198.51.100.2",
);

const baseTs = 1_700_000_000_000;
assert.equal(checkRateLimit("test:ip", 2, baseTs).allowed, true);
assert.equal(checkRateLimit("test:ip", 2, baseTs + 1000).allowed, true);
const blocked = checkRateLimit("test:ip", 2, baseTs + 2000);
assert.equal(blocked.allowed, false);
assert.ok(blocked.retryAfterSeconds > 0);
assert.equal(checkRateLimit("test:ip", 2, baseTs + 61_000).allowed, true);

// 8. Word-boundary triage matching & localized priority label
const boundaryRules: TriageRule[] = [
  {
    id: "r-bakar",
    keyword: "bakar",
    category: "Kebakaran",
    agency_id: "ag-dishub",
    priority: "HIGH",
    urgency_score: 85,
    sla_minutes: 120,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
];
const noSubwordMatch = classifyReport({
  title: "Pembakaran sampah di halaman",
  description: "Ada aktivitas pembakaran sampah pagi ini.",
  category: "Lingkungan & Kebersihan",
  rules: boundaryRules,
  agencies,
});
assert.deepEqual(noSubwordMatch.matchedKeywords, []);

assert.ok(matched.reason.includes("Darurat"));
assert.equal(matched.reason.includes("EMERGENCY"), false);

// 9. Duplicate false-positive prevention (same location + same category without text overlap)
const noFalsePositive = scoreSimilarTickets(
  {
    title: "Saluran air tersumbat lumpur",
    description: "Got mampet setelah hujan deras semalam.",
    category: "Jalan & Infrastruktur",
    location: "Pandanaran",
  },
  [
    {
      id: "t-fp",
      tracking_code: "CIV-2026-FP0001",
      title: "Tiang listrik miring berbahaya",
      description: "Tiang miring di pinggir jalan.",
      category: "Jalan & Infrastruktur",
      location_text: "Jl. Pandanaran",
      status: "NEW",
      priority: "HIGH",
      support_count: 1,
      created_at: "2026-12-03T00:00:00Z",
    },
  ],
);
assert.equal(noFalsePositive.length, 0);

// 10. WIB year in tracking code (2026-12-31T17:30:00Z === 2027-01-01T00:30:00+07:00)
const wibNewYearCode = generateTrackingCode(new Date("2026-12-31T17:30:00.000Z"));
assert.ok(wibNewYearCode.startsWith("CIV-2027-"));

// 11. Same-origin request guard
assert.equal(
  isSameOriginRequest(
    new Request("http://localhost:3000/api/reports", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
      },
    }),
  ),
  true,
);
assert.equal(
  isSameOriginRequest(
    new Request("http://localhost:3000/api/reports", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example",
      },
    }),
  ),
  false,
);
assert.equal(
  isSameOriginRequest(
    new Request("http://localhost:3000/api/reports", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "null",
      },
    }),
  ),
  false,
);
assert.equal(
  isSameOriginRequest(
    new Request("http://localhost:3000/api/reports", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        "sec-fetch-site": "cross-site",
      },
    }),
  ),
  false,
);
assert.equal(
  isSameOriginRequest(
    new Request("http://localhost:3000/api/reports", {
      method: "POST",
      headers: {
        host: "localhost:3000",
      },
    }),
  ),
  false,
);
assert.equal(
  isSameOriginRequest(
    new Request("http://localhost:3000/api/reports", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        "x-forwarded-host": "evil.example",
        origin: "http://evil.example",
      },
    }),
    { NODE_ENV: "production" },
  ),
  false,
);

// 12. Public tracking helpers & SlaTicketInput (REM-16)
assert.deepEqual(sanitizeTrackingCodeParam(" civ-2026-abc234 "), {
  code: "CIV-2026-ABC234",
  valid: true,
});
assert.deepEqual(sanitizeTrackingCodeParam("INVALID"), {
  code: "INVALID",
  valid: false,
});
assert.equal(sanitizeTrackingCodeParam("%E0%A4%A").valid, false);

const mappedEvents = mapPublicTicketEvents([
  {
    id: "ev-1",
    event_type: "TICKET_CREATED",
    public_note: "Laporan baru dibuat",
    created_at: "2026-12-03T01:00:00.000Z",
    profiles: null,
  },
  {
    id: "ev-2",
    event_type: "NOTE_ADDED",
    public_note: "   ",
    created_at: "2026-12-03T02:00:00.000Z",
    profiles: { role: "OFFICER" },
  },
  {
    id: "ev-3",
    event_type: "STATUS_CHANGED",
    public_note: "Sedang ditangani di lapangan",
    created_at: "2026-12-03T03:00:00.000Z",
    profiles: { role: "OFFICER" },
  },
  {
    id: "ev-4",
    event_type: "SLA_CHANGED",
    public_note: null,
    created_at: "2026-12-03T04:00:00.000Z",
    profiles: { role: "ADMIN" },
  },
]);
assert.equal(mappedEvents.length, 3);
assert.equal(mappedEvents[0].actorLabel, "Pelapor");
assert.equal(mappedEvents[1].actorLabel, "Petugas Instansi");
assert.equal(mappedEvents[2].actorLabel, "Administrator");
assert.equal("internal_note" in mappedEvents[1], false);
assert.equal("actor_id" in mappedEvents[1], false);

const wibFormatted = formatWibDateTime("2026-12-03T01:00:00.000Z");
assert.ok(wibFormatted && wibFormatted.includes("WIB"));
assert.equal(formatWibDateTime("not-a-date"), null);

const baseSlaTicket: SlaTicketInput = {
  createdAt: "2026-12-03T00:00:00.000Z",
  slaDeadline: "2026-12-03T04:00:00.000Z",
  status: "IN_PROGRESS",
  completedAt: null,
  updatedAt: "2026-12-03T00:00:00.000Z",
};
assert.equal(
  getSlaMetrics(baseSlaTicket, Date.parse("2026-12-03T01:00:00.000Z")).health,
  "SAFE",
);
assert.equal(
  getSlaMetrics(baseSlaTicket, Date.parse("2026-12-03T03:30:00.000Z")).health,
  "WARNING",
);
assert.equal(
  getSlaMetrics(baseSlaTicket, Date.parse("2026-12-03T05:00:00.000Z")).health,
  "OVERDUE",
);
assert.equal(
  getSlaMetrics({
    ...baseSlaTicket,
    status: "COMPLETED",
    completedAt: "2026-12-03T03:00:00.000Z",
  }).health,
  "COMPLETED_ONTIME",
);
assert.equal(
  getSlaMetrics({
    ...baseSlaTicket,
    status: "COMPLETED",
    completedAt: "2026-12-03T05:00:00.000Z",
  }).health,
  "COMPLETED_LATE",
);

// 13. R2-02 & R2-03: similarQuerySchema length & no "kel" false positive
assert.equal(
  similarQuerySchema.safeParse({ location: "a".repeat(250) }).success,
  true,
);
assert.equal(
  similarQuerySchema.safeParse({ location: "a".repeat(321) }).success,
  false,
);

const noKelFalsePositive = scoreSimilarTickets(
  {
    title: "Lampu taman rusak",
    description: "Perlu perbaikan segera.",
    category: "Lalu Lintas & Penerangan",
    location: composeLocationText("Jl. Pemuda", "Sekayu"),
  },
  [
    {
      id: "t-kel",
      tracking_code: "CIV-2026-KEL001",
      title: "Rambu lalu lintas rusak",
      description: "Tiang miring.",
      category: "Lalu Lintas & Penerangan",
      location_text: composeLocationText("Jl. Majapahit", "Pedurungan"),
      status: "NEW",
      priority: "MEDIUM",
      support_count: 1,
      created_at: "2026-12-03T00:00:00Z",
    },
  ],
);
assert.equal(noKelFalsePositive.length, 0);

// 14. R2-07, R2-09, R2-13, R2-14: PDF /AA & hex-escape, triage whitespace/hyphen & cross-field, Lainnya->DPU, REJECTED SLA, upper limits
assert.equal(
  detectEvidenceMimeFromBytes(
    Buffer.from("%PDF-1.7\n1 0 obj\n<< /AA << >> >>\nendobj", "latin1"),
  ),
  null,
);
assert.equal(
  detectEvidenceMimeFromBytes(
    Buffer.from("%PDF-1.7\n1 0 obj\n<< /#4AAvaScript () >>\nendobj", "latin1"),
  ),
  null,
);

const newlineMatch = classifyReport({
  title: "Bahaya kabel\nputus di lampu lalu-lintas",
  description: "Mohon segera ditangani.",
  category: "Lainnya",
  rules,
  agencies,
});
assert.equal(newlineMatch.priority, "EMERGENCY");

const crossFieldNoMatch = classifyReport({
  title: "Perbaikan tiang dan kabel",
  description: "putus asa menunggu tindak lanjut.",
  category: "Lainnya",
  rules,
  agencies,
});
assert.deepEqual(crossFieldNoMatch.matchedKeywords, []);

const agenciesWithDpu: Agency[] = [
  {
    id: "ag-dinsos",
    name: "Dinas Sosial",
    code: "DINSOS",
    description: null,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
  ...agencies,
];
const lainnyaFallback = classifyReport({
  title: "Permintaan perbaikan umum",
  description: "Fasilitas publik perlu dicek.",
  category: "Lainnya",
  rules,
  agencies: agenciesWithDpu,
});
assert.equal(lainnyaFallback.agencyId, "ag-pu");

assert.equal(
  getSlaMetrics({
    ...baseSlaTicket,
    status: "REJECTED",
    completedAt: "2026-12-03T02:00:00.000Z",
  }).countdownText,
  "Laporan ditolak",
);

assert.equal(
  reportFormSchema.safeParse({
    title: "a".repeat(161),
    description: "Deskripsi cukup panjang untuk validasi.",
    category: "Lainnya",
    location: "Jl. Pemuda",
    kelurahan: "Sekayu",
    rtRw: "",
    isAnonymous: true,
    reporterName: "",
    reporterContact: "",
  }).success,
  false,
);
assert.equal(
  reportFormSchema.safeParse({
    title: "Judul laporan cukup panjang",
    description: "a".repeat(3001),
    category: "Lainnya",
    location: "Jl. Pemuda",
    kelurahan: "Sekayu",
    rtRw: "",
    isAnonymous: true,
    reporterName: "",
    reporterContact: "",
  }).success,
  false,
);

// 15. S3-07 & S3-08: maskLocationToKelurahan, private EVIDENCE_ADDED filter, REJECTED past-deadline SLA
assert.equal(
  maskLocationToKelurahan("Jl. Pemuda No. 5, Kel. Sekayu, RT/RW 01/02"),
  "Kel. Sekayu",
);
const filteredEvidenceEvents = mapPublicTicketEvents([
  {
    id: "ev-priv",
    event_type: "EVIDENCE_ADDED",
    public_note: null,
    new_value: { is_public: false },
    created_at: "2026-12-03T01:00:00.000Z",
    profiles: { role: "OFFICER" },
  },
  {
    id: "ev-pub",
    event_type: "EVIDENCE_ADDED",
    public_note: "Foto perbaikan",
    new_value: { is_public: true },
    created_at: "2026-12-03T02:00:00.000Z",
    profiles: { role: "OFFICER" },
  },
]);
assert.equal(filteredEvidenceEvents.length, 1);
assert.equal(filteredEvidenceEvents[0].id, "ev-pub");

const rejectedLateSla = getSlaMetrics({
  ...baseSlaTicket,
  status: "REJECTED",
  completedAt: "2026-12-03T10:00:00.000Z",
});
assert.equal(rejectedLateSla.isOverdue, false);
assert.equal(rejectedLateSla.countdownText, "Laporan ditolak");

console.log("Sprint 2 checks passed");
