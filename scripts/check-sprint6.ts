import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DEMO_ROLES, isDemoModeEnabled } from "../src/lib/demo/config.ts";
import { buildDemoDataset } from "../src/lib/demo/dataset.ts";
import { verifyAuditChain } from "../src/lib/server/audit.ts";
import { getSlaMetrics } from "../src/lib/sla.ts";

// 1. Demo mode gating (PRD §12: disabled in production unless explicitly enabled)
assert.equal(
  isDemoModeEnabled({ NODE_ENV: "production" } as NodeJS.ProcessEnv),
  false,
);
assert.equal(
  isDemoModeEnabled({
    NODE_ENV: "production",
    ENABLE_DEMO_MODE: "false",
  } as NodeJS.ProcessEnv),
  false,
);
assert.equal(
  isDemoModeEnabled({
    NODE_ENV: "production",
    ENABLE_DEMO_MODE: "true",
  } as NodeJS.ProcessEnv),
  true,
);
assert.equal(
  isDemoModeEnabled({ NODE_ENV: "development" } as NodeJS.ProcessEnv),
  true,
);
assert.equal(
  isDemoModeEnabled({
    NODE_ENV: "development",
    ENABLE_DEMO_MODE: "false",
  } as NodeJS.ProcessEnv),
  false,
);

// 2. Demo roles include CITIZEN, ADMIN, and >= 2 distinct OFFICER roles
assert.ok(DEMO_ROLES.some((r) => r.role === "CITIZEN"));
assert.ok(DEMO_ROLES.some((r) => r.role === "ADMIN"));
const officerRoles = DEMO_ROLES.filter((r) => r.role === "OFFICER");
assert.ok(officerRoles.length >= 2);
assert.equal(
  new Set(officerRoles.map((r) => r.agencyId)).size,
  officerRoles.length,
);

// 3. Demo dataset satisfies PRD §11 (4-6 agencies, 30-40 tickets, all statuses & scenarios)
const nowMs = Date.UTC(2026, 11, 5, 8, 0, 0);
const dataset = buildDemoDataset(nowMs);
assert.ok(dataset.agencies.length >= 4 && dataset.agencies.length <= 6);
assert.ok(dataset.tickets.length >= 30 && dataset.tickets.length <= 40);

const statuses = new Set(dataset.tickets.map((t) => t.status));
for (const expectedStatus of [
  "NEW",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
] as const) {
  assert.ok(
    statuses.has(expectedStatus),
    `Missing demo status: ${expectedStatus}`,
  );
}

const slaHealths = new Set(
  dataset.tickets.map((t) => getSlaMetrics(t, nowMs, "CALENDAR").health),
);
for (const expectedHealth of [
  "SAFE",
  "WARNING",
  "OVERDUE",
  "COMPLETED_ONTIME",
  "COMPLETED_LATE",
] as const) {
  assert.ok(
    slaHealths.has(expectedHealth),
    `Missing demo SLA health: ${expectedHealth}`,
  );
}

assert.ok(dataset.tickets.some((t) => t.isAnonymous));
assert.ok(dataset.tickets.some((t) => t.hasEvidence));
assert.ok(dataset.tickets.some((t) => t.transferCount > 0));
assert.ok(dataset.tickets.some((t) => t.isEscalated));

// 4. Demo audit chains: 34 normal tickets PASS verifyAuditChain, DEMO-2026-014 FAILS on seq #2
let validCount = 0;
let tamperedDetected = false;
for (const ticket of dataset.tickets) {
  const chain = dataset.auditLogs.filter((l) => l.ticketId === ticket.id);
  const res = verifyAuditChain(ticket.id, chain);
  if (ticket.tamperTestCase) {
    assert.equal(res.valid, false);
    assert.equal(res.firstBrokenSequence, 2);
    assert.equal(res.failureReason, "HASH_MISMATCH");
    tamperedDetected = true;
  } else {
    assert.equal(
      res.valid,
      true,
      `Expected valid audit chain for ${ticket.trackingCode}, got ${res.failureReason}`,
    );
    validCount += 1;
  }
}
assert.equal(validCount, dataset.tickets.length - 1);
assert.equal(tamperedDetected, true);

// 5. Security hardening checks: production CSP omits unsafe-eval & Landing/Demo avoid useCivitas
const nextConfigSrc = fs.readFileSync(
  path.join(process.cwd(), "next.config.ts"),
  "utf8",
);
assert.ok(nextConfigSrc.includes('process.env.NODE_ENV === "production"'));
assert.ok(nextConfigSrc.includes("script-src 'self' 'unsafe-inline'"));

const landingSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/page.tsx"),
  "utf8",
);
assert.equal(landingSrc.includes("useCivitas"), false);

const demoSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/demo/page.tsx"),
  "utf8",
);
assert.equal(demoSrc.includes("useCivitas"), false);

// 6. HIGH-06: Live demo mutations append chained SHA-256 audit entries and handle EMPTY_CHAIN
const demoViewSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/demo/demo-portal-view.tsx"),
  "utf8",
);
assert.ok(demoViewSrc.includes("appendDemoAuditEntry"));
assert.ok(demoViewSrc.includes("EMPTY_CHAIN"));

console.log("Sprint 6 checks passed.");
