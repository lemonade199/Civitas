import assert from "node:assert/strict";
import {
  composeLocationText,
  reportFormSchema,
  sanitizeFileName,
  validateEvidenceFile,
} from "../src/lib/validations/report.ts";
import {
  classifyReport,
  computeSlaDeadline,
  generateTrackingCode,
  scoreSimilarTickets,
} from "../src/lib/server/triage.ts";
import { GENESIS_HASH, computeAuditHash } from "../src/lib/server/audit.ts";
import { checkRateLimit } from "../src/lib/server/rate-limit.ts";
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

// 2. Evidence validation & helpers
assert.equal(
  validateEvidenceFile({ name: "foto.jpg", type: "image/jpeg", size: 1024 }),
  null,
);
assert.equal(
  validateEvidenceFile({
    name: "doc.pdf",
    type: "application/pdf",
    size: 5 * 1024 * 1024,
  }),
  null,
);
assert.notEqual(
  validateEvidenceFile({ name: "script.exe", type: "application/x-msdownload", size: 512 }),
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
    size: 5 * 1024 * 1024 + 1,
  }),
  null,
);
assert.equal(
  composeLocationText("Jl. Pemuda", "Sekayu", "02/04"),
  "Jl. Pemuda, Kel. Sekayu, RT/RW 02/04",
);
assert.equal(sanitizeFileName("../../evil file?.jpg"), "evil_file_.jpg");

// 3. Server Smart Triage
const agencies: Agency[] = [
  {
    id: "ag-dishub",
    name: "Dinas Perhubungan",
    code: "DISHUB",
    description: null,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "ag-pu",
    name: "Dinas Pekerjaan Umum",
    code: "DPU",
    description: null,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  },
];

const rules: TriageRule[] = [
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

const fallbackCat = classifyReport({
  title: "Pagar jembatan rusak",
  description: "Pagar pembatas jembatan berkarat dan patah.",
  category: "Jalan & Infrastruktur",
  rules,
  agencies,
});
assert.equal(fallbackCat.agencyId, "ag-pu");
assert.equal(fallbackCat.priority, "MEDIUM");

const fallbackOther = classifyReport({
  title: "Laporan umum lainnya",
  description: "Permintaan pengecekan fasilitas umum warga.",
  category: "Lainnya",
  rules,
  agencies,
});
assert.equal(fallbackOther.priority, "LOW");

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

// 5. Tracking code & SLA deadline
const code = generateTrackingCode(new Date("2026-12-03T00:00:00Z"));
assert.match(code, /^CIV-2026-[A-HJ-NP-Z2-9]{6}$/);

const created = new Date("2026-12-03T02:00:00Z"); // 09:00 WIB Thursday
const calDeadline = computeSlaDeadline(created, 240, "CALENDAR");
assert.equal(calDeadline.toISOString(), "2026-12-03T06:00:00.000Z");

// 6. Audit hash determinism
const h1 = computeAuditHash({
  prevHash: GENESIS_HASH,
  sequenceNumber: 1,
  eventType: "TICKET_CREATED",
  payload: { b: 2, a: 1 },
  createdAt: "2026-12-03T00:00:00.000Z",
});
const h2 = computeAuditHash({
  prevHash: GENESIS_HASH,
  sequenceNumber: 1,
  eventType: "TICKET_CREATED",
  payload: { a: 1, b: 2 },
  createdAt: "2026-12-03T00:00:00.000Z",
});
const hTampered = computeAuditHash({
  prevHash: GENESIS_HASH,
  sequenceNumber: 1,
  eventType: "TICKET_CREATED",
  payload: { a: 1, b: 99 },
  createdAt: "2026-12-03T00:00:00.000Z",
});
assert.equal(h1, h2);
assert.notEqual(h1, hTampered);
assert.equal(h1.length, 64);

// 7. Rate limiter
const baseTs = 1_700_000_000_000;
assert.equal(checkRateLimit("test:ip", 2, baseTs).allowed, true);
assert.equal(checkRateLimit("test:ip", 2, baseTs + 1000).allowed, true);
const blocked = checkRateLimit("test:ip", 2, baseTs + 2000);
assert.equal(blocked.allowed, false);
assert.ok(blocked.retryAfterSeconds > 0);
assert.equal(checkRateLimit("test:ip", 2, baseTs + 61_000).allowed, true);

console.log("Sprint 2 checks passed");
