import assert from "node:assert/strict";
import {
  computeBusinessElapsedMs,
  formatSlaMinutesLabel,
  getSlaMetrics,
  type SlaTicketInput,
} from "../src/lib/sla.ts";
import {
  adminAgencyCreateSchema,
  adminAgencyUpdateSchema,
  adminClassificationUpdateSchema,
  adminSettingsUpdateSchema,
  adminSlaUpdateSchema,
  adminTriageRuleCreateSchema,
  adminTriageSimulateSchema,
  adminUserCreateSchema,
  adminUserUpdateSchema,
  verifyCronSecret,
} from "../src/lib/validations/admin.ts";

// 1. BE-03: SLA rounding must NOT mark active tickets OVERDUE while remainingMs > 0
const sevenDayTicket: SlaTicketInput = {
  createdAt: "2026-12-01T00:00:00.000Z",
  slaDeadline: "2026-12-08T00:00:00.000Z",
  slaDurationMinutes: 7 * 24 * 60,
  status: "IN_PROGRESS",
  completedAt: null,
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const fiftyMinBefore = Date.parse("2026-12-08T00:00:00.000Z") - 50 * 60_000;
const nearDeadline = getSlaMetrics(sevenDayTicket, fiftyMinBefore, "CALENDAR");
assert.equal(nearDeadline.health, "WARNING");
assert.equal(nearDeadline.isOverdue, false);
assert.equal(nearDeadline.utilizationPct, 99);
assert.equal(nearDeadline.countdownText, "Sisa 50m");

const exactDeadline = Date.parse("2026-12-08T00:00:00.000Z");
assert.equal(
  getSlaMetrics(sevenDayTicket, exactDeadline, "CALENDAR").health,
  "OVERDUE",
);
assert.equal(
  getSlaMetrics(sevenDayTicket, exactDeadline + 120_000, "CALENDAR").isOverdue,
  true,
);

// 2. BE-04: BUSINESS SLA mode (Mon-Fri 08:00-17:00 WIB)
// Friday 15:00 WIB (08:00 UTC) + 4h business = Monday 10:00 WIB (03:00 UTC)
const bizTicket: SlaTicketInput = {
  createdAt: "2026-12-04T08:00:00.000Z",
  slaDeadline: "2026-12-07T03:00:00.000Z",
  slaDurationMinutes: 240,
  status: "ACCEPTED",
  completedAt: null,
  updatedAt: "2026-12-04T08:00:00.000Z",
};

// Saturday 12:00 WIB (05:00 UTC) -> only Friday 15:00-17:00 (120m / 240m = 50% SAFE)
const satNoon = Date.parse("2026-12-05T05:00:00.000Z");
const bizSat = getSlaMetrics(bizTicket, satNoon, "BUSINESS");
assert.equal(bizSat.health, "SAFE");
assert.equal(bizSat.utilizationPct, 50);

// Monday 09:30 WIB (02:30 UTC) -> 120m Fri + 90m Mon = 210m / 240m = 88% WARNING
const monMorning = Date.parse("2026-12-07T02:30:00.000Z");
const bizMonWarn = getSlaMetrics(bizTicket, monMorning, "BUSINESS");
assert.equal(bizMonWarn.health, "WARNING");
assert.equal(bizMonWarn.utilizationPct, 88);
assert.equal(bizMonWarn.isOverdue, false);

// Monday 10:05 WIB (03:05 UTC) -> OVERDUE
const monOverdue = Date.parse("2026-12-07T03:05:00.000Z");
const bizMonLate = getSlaMetrics(bizTicket, monOverdue, "BUSINESS");
assert.equal(bizMonLate.health, "OVERDUE");
assert.equal(bizMonLate.isOverdue, true);

// Multi-week jump check: 1 full week = 45 business hours
assert.equal(
  computeBusinessElapsedMs(
    Date.parse("2026-12-07T01:00:00.000Z"),
    Date.parse("2026-12-14T01:00:00.000Z"),
  ),
  45 * 60 * 60_000,
);

assert.equal(formatSlaMinutesLabel(90), "1 jam 30 mnt");
assert.equal(formatSlaMinutesLabel(240), "4 jam");
assert.equal(formatSlaMinutesLabel(4320), "3 hari");

// 3. Admin Zod validations
assert.equal(
  adminSlaUpdateSchema.safeParse({
    slaDurationMinutes: 480,
    reason: "Eskalasi teknis lapangan membutuhkan tambahan waktu.",
  }).success,
  true,
);
assert.equal(
  adminSlaUpdateSchema.safeParse({
    slaDurationMinutes: 10,
    reason: "Terlalu singkat",
  }).success,
  false,
);
assert.equal(
  adminSlaUpdateSchema.safeParse({
    slaDurationMinutes: 240,
    reason: "abc",
  }).success,
  false,
);

assert.equal(
  adminClassificationUpdateSchema.safeParse({
    category: "Jalan & Infrastruktur",
    priority: "HIGH",
    urgencyScore: 82,
    agencyId: "11111111-1111-1111-1111-111111111111",
    reason: "Laporan termasuk kewenangan perbaikan jalan DPU.",
  }).success,
  true,
);
assert.equal(
  adminClassificationUpdateSchema.safeParse({
    category: "Tidak Valid",
    priority: "HIGH",
    urgencyScore: 82,
    agencyId: "11111111-1111-1111-1111-111111111111",
    reason: "Alasan cukup panjang",
  }).success,
  false,
);

assert.equal(
  adminAgencyCreateSchema.safeParse({
    name: "Dinas Pemadam Kebakaran",
    code: "damkar",
    description: "Penanggulangan kebakaran.",
  }).success,
  true,
);
assert.equal(
  adminAgencyCreateSchema.safeParse({
    name: "Damkar",
    code: "bad code!",
    description: "",
  }).success,
  false,
);
assert.equal(adminAgencyUpdateSchema.safeParse({}).success, false);
assert.equal(
  adminAgencyUpdateSchema.safeParse({ isActive: false }).success,
  true,
);

assert.equal(
  adminUserCreateSchema.safeParse({
    fullName: "Petugas Baru",
    email: "petugas@civitas.go.id",
    password: "Password123!",
    role: "OFFICER",
    agencyId: null,
  }).success,
  false,
);
assert.equal(
  adminUserCreateSchema.safeParse({
    fullName: "Admin Baru",
    email: "admin@civitas.go.id",
    password: "Password123!",
    role: "ADMIN",
    agencyId: "11111111-1111-1111-1111-111111111111",
  }).success,
  false,
);
assert.equal(
  adminUserCreateSchema.safeParse({
    fullName: "Petugas Dishub",
    email: "dishub@civitas.go.id",
    password: "Password123!",
    role: "OFFICER",
    agencyId: "11111111-1111-1111-1111-111111111111",
  }).success,
  true,
);
assert.equal(adminUserUpdateSchema.safeParse({}).success, false);
assert.equal(
  adminUserUpdateSchema.safeParse({
    fullName: "Nama\0Null",
  }).success,
  false,
);

assert.equal(
  adminTriageRuleCreateSchema.safeParse({
    keyword: "Banjir Bandang",
    category: "Lingkungan & Kebersihan",
    agencyId: "11111111-1111-1111-1111-111111111111",
    priority: "EMERGENCY",
    urgencyScore: 95,
    slaMinutes: 240,
  }).success,
  true,
);
assert.equal(
  adminTriageSimulateSchema.safeParse({
    title: "Kabel putus di jalan raya",
    description: "",
    category: "",
  }).success,
  true,
);

assert.equal(
  adminSettingsUpdateSchema.safeParse({
    slaMode: "BUSINESS",
    publicRateLimitPerMin: 10,
  }).success,
  true,
);
assert.equal(
  adminSettingsUpdateSchema.safeParse({
    slaMode: "BUSINESS",
    publicRateLimitPerMin: 100,
  }).success,
  false,
);

// 4. Cron Bearer secret verification (>= 32 chars required)
const validCronToken = "super-secret-cron-token-minimum-32-chars";
assert.equal(
  verifyCronSecret(`Bearer ${validCronToken}`, validCronToken),
  true,
);
assert.equal(
  verifyCronSecret("Bearer wrong-secret-cron-token-32-chars", validCronToken),
  false,
);
assert.equal(verifyCronSecret(validCronToken, validCronToken), false);
assert.equal(
  verifyCronSecret("Bearer too-short-cron-secret", "too-short-cron-secret"),
  false,
);
assert.equal(verifyCronSecret("Bearer anything-here", undefined), false);

console.log("Sprint 4 checks passed");
