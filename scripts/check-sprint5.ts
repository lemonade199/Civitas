import assert from "node:assert/strict";
import {
  GENESIS_HASH,
  computeAuditHash,
  runControlledTamperSimulation,
  verifyAuditChain,
  type AuditLogRecord,
} from "../src/lib/server/audit.ts";
import { adminAuditVerifySchema } from "../src/lib/validations/audit.ts";
import {
  computeTransparencyAnalytics,
  filterTransparencyTickets,
  formatDurationSummary,
  type TransparencyAgencyInfo,
  type TransparencyTicketMetricRow,
} from "../src/lib/transparency.ts";

function buildValidChain(ticketId: string): AuditLogRecord[] {
  const actor1 = null;
  const actor2 = "11111111-1111-4111-8111-111111111111";
  const t1 = "2026-12-01T01:00:00.000Z";
  const t2 = "2026-12-01T02:30:00.000Z";
  const t3 = "2026-12-01T04:00:00.000Z";

  const p1 = { tracking_code: "CIV-2026-TST001", status: "NEW" };
  const h1 = computeAuditHash({
    ticketId,
    actorId: actor1,
    prevHash: GENESIS_HASH,
    sequenceNumber: 1,
    eventType: "TICKET_CREATED",
    payload: p1,
    createdAt: t1,
  });

  const p2 = { from_status: "NEW", to_status: "ACCEPTED" };
  const h2 = computeAuditHash({
    ticketId,
    actorId: actor2,
    prevHash: h1,
    sequenceNumber: 2,
    eventType: "TICKET_RECEIVED",
    payload: p2,
    createdAt: t2,
  });

  const p3 = { from_status: "ACCEPTED", to_status: "COMPLETED" };
  const h3 = computeAuditHash({
    ticketId,
    actorId: actor2,
    prevHash: h2,
    sequenceNumber: 3,
    eventType: "COMPLETED",
    payload: p3,
    createdAt: t3,
  });

  return [
    {
      id: "log-1",
      ticketId,
      sequenceNumber: 1,
      eventType: "TICKET_CREATED",
      payload: p1,
      actorId: actor1,
      prevHash: GENESIS_HASH,
      currentHash: h1,
      createdAt: t1,
    },
    {
      id: "log-2",
      ticketId,
      sequenceNumber: 2,
      eventType: "TICKET_RECEIVED",
      payload: p2,
      actorId: actor2,
      prevHash: h1,
      currentHash: h2,
      createdAt: t2,
    },
    {
      id: "log-3",
      ticketId,
      sequenceNumber: 3,
      eventType: "COMPLETED",
      payload: p3,
      actorId: actor2,
      prevHash: h2,
      currentHash: h3,
      createdAt: t3,
    },
  ];
}

// 1. Valid SHA-256 chain verification & PostgreSQL +00:00 timestamp readback
const ticketId = "22222222-2222-4222-8222-222222222222";
const chain = buildValidChain(ticketId);
const validResult = verifyAuditChain(ticketId, chain);
assert.equal(validResult.valid, true);
assert.equal(validResult.totalEvents, 3);
assert.equal(validResult.verifiedEvents, 3);
assert.equal(validResult.firstBrokenSequence, null);
assert.equal(validResult.failureReason, null);

const pgTimestampChain = chain.map((entry) => ({
  ...entry,
  createdAt: entry.createdAt.replace(".000Z", "+00:00"),
}));
assert.equal(verifyAuditChain(ticketId, pgTimestampChain).valid, true);

// 2. Empty chain
const emptyRes = verifyAuditChain(ticketId, []);
assert.equal(emptyRes.valid, false);
assert.equal(emptyRes.failureReason, "EMPTY_CHAIN");

// 3. Payload tampering on Seq #2 without rehashing -> HASH_MISMATCH at #2 + PREV_HASH_MISMATCH at #3
const tamperedPayloadChain = chain.map((e) =>
  e.sequenceNumber === 2
    ? { ...e, payload: { ...e.payload, tampered: true } }
    : e,
);
const tamperedPayloadRes = verifyAuditChain(ticketId, tamperedPayloadChain);
assert.equal(tamperedPayloadRes.valid, false);
assert.equal(tamperedPayloadRes.firstBrokenSequence, 2);
assert.equal(tamperedPayloadRes.failureReason, "HASH_MISMATCH");
assert.equal(tamperedPayloadRes.entries[1].failureReason, "HASH_MISMATCH");
assert.equal(tamperedPayloadRes.entries[2].failureReason, "PREV_HASH_MISMATCH");

// 4. Forged current_hash on Seq #2 -> breaks Seq #3 PREV_HASH_MISMATCH
const forgedHash = computeAuditHash({
  ticketId,
  actorId: chain[1].actorId,
  prevHash: chain[1].prevHash,
  sequenceNumber: 2,
  eventType: chain[1].eventType,
  payload: { forged: true },
  createdAt: chain[1].createdAt,
});
const forgedChain = chain.map((e) =>
  e.sequenceNumber === 2
    ? { ...e, payload: { forged: true }, currentHash: forgedHash }
    : e,
);
const forgedRes = verifyAuditChain(ticketId, forgedChain);
assert.equal(forgedRes.valid, false);
assert.equal(forgedRes.firstBrokenSequence, 3);
assert.equal(forgedRes.failureReason, "PREV_HASH_MISMATCH");

// 5. Timestamp & actorId tampering -> HASH_MISMATCH
const timeTampered = chain.map((e) =>
  e.sequenceNumber === 1
    ? { ...e, createdAt: "2026-12-01T01:05:00.000Z" }
    : e,
);
assert.equal(verifyAuditChain(ticketId, timeTampered).failureReason, "HASH_MISMATCH");

const actorTampered = chain.map((e) =>
  e.sequenceNumber === 2
    ? { ...e, actorId: "33333333-3333-4333-8333-333333333333" }
    : e,
);
assert.equal(verifyAuditChain(ticketId, actorTampered).failureReason, "HASH_MISMATCH");

// 6. Wrong genesis hash & sequence gap
const badGenesis = chain.map((e) =>
  e.sequenceNumber === 1 ? { ...e, prevHash: "f".repeat(64) } : e,
);
assert.equal(verifyAuditChain(ticketId, badGenesis).failureReason, "GENESIS_MISMATCH");

const gapChain = [chain[0], chain[2]];
assert.equal(verifyAuditChain(ticketId, gapChain).failureReason, "SEQUENCE_MISMATCH");

// 7. Controlled tamper simulation (read-only in-memory, zero mutation to input)
const originalSnapshot = JSON.stringify(chain);
const sim = runControlledTamperSimulation(ticketId, chain, 2);
assert.equal(sim.simulatedOnly, true);
assert.equal(sim.tamperedSequence, 2);
assert.equal(sim.originalResult.valid, true);
assert.equal(sim.tamperedResult.valid, false);
assert.equal(sim.tamperedResult.firstBrokenSequence, 2);
assert.equal(JSON.stringify(chain), originalSnapshot);

// 8. Admin audit verify schema validation
assert.equal(adminAuditVerifySchema.safeParse({ mode: "all" }).success, true);
assert.equal(
  adminAuditVerifySchema.safeParse({ mode: "ticket", ticketId }).success,
  true,
);
assert.equal(
  adminAuditVerifySchema.safeParse({ mode: "ticket" }).success,
  false,
);
assert.equal(
  adminAuditVerifySchema.safeParse({
    mode: "simulate_tamper",
    ticketId: "not-a-uuid",
  }).success,
  false,
);

// 9. Transparency duration formatting & analytics engine
assert.equal(formatDurationSummary(null), "-");
assert.equal(formatDurationSummary(30_000), "< 1 mnt");
assert.equal(formatDurationSummary(45 * 60_000), "45 mnt");
assert.equal(formatDurationSummary(150 * 60_000), "2 jam 30 mnt");
assert.equal(formatDurationSummary(26 * 60 * 60_000), "1 hari 2 jam");

const agencies: TransparencyAgencyInfo[] = [
  { id: "ag-1", name: "Dinas Perhubungan", code: "DISHUB", isActive: true },
  { id: "ag-2", name: "Dinas Pekerjaan Umum", code: "DPU", isActive: true },
];

// Now = 2026-12-04T18:00:00Z -> WIB 2026-12-05T01:00:00+07:00
const nowMs = Date.parse("2026-12-04T18:00:00.000Z");

const sampleTickets: TransparencyTicketMetricRow[] = [
  {
    agencyId: "ag-1",
    category: "Lalu Lintas & Penerangan",
    priority: "HIGH",
    status: "COMPLETED",
    slaHealth: "COMPLETED_ONTIME",
    isEscalated: false,
    transferCount: 0,
    createdAt: "2026-12-04T17:30:00.000Z", // WIB 2026-12-05 00:30
    completedAt: "2026-12-04T19:30:00.000Z", // 2 jam
    firstResponseAt: "2026-12-04T18:00:00.000Z", // 30 mnt
  },
  {
    agencyId: "ag-1",
    category: "Lalu Lintas & Penerangan",
    priority: "MEDIUM",
    status: "COMPLETED",
    slaHealth: "COMPLETED_LATE",
    isEscalated: true,
    transferCount: 1,
    createdAt: "2026-12-03T10:00:00.000Z",
    completedAt: "2026-12-03T14:00:00.000Z", // 4 jam
    firstResponseAt: "2026-12-03T11:00:00.000Z", // 1 jam (avg resp ag-1 = 45 mnt, avg res = 3 jam)
  },
  {
    agencyId: "ag-2",
    category: "Jalan & Infrastruktur",
    priority: "EMERGENCY",
    status: "IN_PROGRESS",
    slaHealth: "OVERDUE",
    isEscalated: true,
    transferCount: 2,
    createdAt: "2026-12-04T08:00:00.000Z",
    completedAt: null,
    firstResponseAt: "2026-12-04T09:00:00.000Z", // 60 mnt
  },
  {
    agencyId: "ag-2",
    category: "Jalan & Infrastruktur",
    priority: "LOW",
    status: "NEW",
    slaHealth: "SAFE",
    isEscalated: false,
    transferCount: 0,
    createdAt: "2026-11-20T08:00:00.000Z",
    completedAt: null,
    firstResponseAt: null,
  },
];

const analytics = computeTransparencyAnalytics(sampleTickets, agencies, nowMs);
assert.equal(analytics.kpis.total, 4);
assert.equal(analytics.kpis.completed, 2);
assert.equal(analytics.kpis.inProgress, 1);
assert.equal(analytics.kpis.open, 1);
assert.equal(analytics.kpis.overdue, 1);
assert.equal(analytics.kpis.lateCompleted, 1);
assert.equal(analytics.kpis.escalated, 2);
assert.equal(analytics.kpis.totalTransfers, 3);
assert.equal(analytics.kpis.onTimeCount, 1);
assert.equal(analytics.kpis.onTimePct, 50);
assert.equal(analytics.kpis.responseSampleCount, 3);
assert.equal(analytics.kpis.avgResponseLabel, "50 mnt");
assert.equal(analytics.kpis.resolutionSampleCount, 2);
assert.equal(analytics.kpis.avgResolutionLabel, "3 jam");

// WIB trend check: 2026-12-04T17:30:00Z is 2026-12-05 in WIB
const lastTrendBucket = analytics.trend7Days[analytics.trend7Days.length - 1];
assert.equal(lastTrendBucket.key, "2026-12-05");
assert.equal(lastTrendBucket.incoming, 1);
assert.equal(lastTrendBucket.resolved, 1);

// Agency ranking: ag-1 has 50% SLA on-time, ag-2 has 0%
assert.equal(analytics.agencyComparison[0].agencyId, "ag-1");
assert.equal(analytics.agencyComparison[0].onTimePct, 50);
assert.equal(analytics.agencyComparison[0].avgResponseLabel, "45 mnt");
assert.equal(analytics.agencyComparison[0].avgResolutionLabel, "3 jam");
assert.equal(analytics.agencyComparison[1].agencyId, "ag-2");
assert.equal(analytics.agencyComparison[1].overdue, 1);

// Date range filter (7D excludes 2026-11-20 ticket)
const filtered7d = filterTransparencyTickets(
  sampleTickets,
  { range: "7D", category: "ALL", agencyId: "ALL", status: "ALL" },
  nowMs,
);
assert.equal(filtered7d.length, 3);

console.log("Sprint 5 checks passed.");
