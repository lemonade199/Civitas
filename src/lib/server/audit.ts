import { createHash } from "node:crypto";

export const GENESIS_HASH = "0".repeat(64);

export function canonicalizeJson(value: unknown): string {
  if (value === null || value === undefined || typeof value !== "object") {
    return value === undefined ? "null" : JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value
      .map((item) => (item === undefined ? "null" : canonicalizeJson(item)))
      .join(",")}]`;
  }

  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const entries = sortedKeys
    .filter((key) => record[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${canonicalizeJson(record[key])}`);

  return `{${entries.join(",")}}`;
}

export function computeAuditHash(input: {
  ticketId: string;
  actorId: string | null;
  prevHash: string;
  sequenceNumber: number;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}): string {
  const parsed = new Date(input.createdAt);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Invalid audit timestamp");
  }

  const canonical = canonicalizeJson({
    ticketId: input.ticketId,
    actorId: input.actorId,
    prevHash: input.prevHash,
    sequenceNumber: input.sequenceNumber,
    eventType: input.eventType,
    payload: input.payload,
    createdAt: parsed.toISOString(),
  });

  return createHash("sha256").update(canonical).digest("hex");
}

export type AuditFailureReason =
  | "EMPTY_CHAIN"
  | "SEQUENCE_MISMATCH"
  | "INVALID_TIMESTAMP"
  | "GENESIS_MISMATCH"
  | "PREV_HASH_MISMATCH"
  | "HASH_MISMATCH";

export type AuditEntryFailureReason = Exclude<AuditFailureReason, "EMPTY_CHAIN">;

export interface AuditLogRecord {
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

export interface AuditEntryVerification {
  id: string;
  sequenceNumber: number;
  eventType: string;
  createdAt: string;
  valid: boolean;
  failureReason: AuditEntryFailureReason | null;
  expectedPrevHash: string | null;
  actualPrevHash: string;
  expectedHash: string | null;
  actualHash: string;
}

export interface AuditChainVerificationResult {
  ticketId: string;
  valid: boolean;
  totalEvents: number;
  verifiedEvents: number;
  firstBrokenSequence: number | null;
  failureReason: AuditFailureReason | null;
  latestSequence: number;
  latestHash: string | null;
  entries: AuditEntryVerification[];
}

export interface AuditTamperSimulationResult {
  simulatedOnly: true;
  ticketId: string;
  tamperedSequence: number;
  mutationDescription: string;
  originalResult: AuditChainVerificationResult;
  tamperedResult: AuditChainVerificationResult;
}

const AUDIT_FAILURE_LABELS: Record<AuditFailureReason, string> = {
  EMPTY_CHAIN: "Belum ada catatan audit pada tiket ini.",
  SEQUENCE_MISMATCH: "Urutan sequence event tidak berurutan atau ada celah/duplikasi.",
  INVALID_TIMESTAMP: "Timestamp event tidak valid sehingga hash tidak dapat direkonstruksi.",
  GENESIS_MISMATCH: "Event pertama tidak merujuk ke Genesis Hash (64 nol).",
  PREV_HASH_MISMATCH: "prev_hash tidak cocok dengan hash event sebelumnya (rantai terputus).",
  HASH_MISMATCH: "current_hash tidak cocok dengan hasil kalkulasi ulang SHA-256.",
};

export function getAuditFailureLabel(reason: AuditFailureReason | null): string {
  if (!reason) return "Integritas rantai hash SHA-256 terverifikasi valid.";
  return AUDIT_FAILURE_LABELS[reason];
}

export function verifyAuditChain(
  ticketId: string,
  entries: AuditLogRecord[],
): AuditChainVerificationResult {
  if (entries.length === 0) {
    return {
      ticketId,
      valid: false,
      totalEvents: 0,
      verifiedEvents: 0,
      firstBrokenSequence: null,
      failureReason: "EMPTY_CHAIN",
      latestSequence: 0,
      latestHash: null,
      entries: [],
    };
  }

  const sorted = [...entries].sort((a, b) => {
    if (a.sequenceNumber !== b.sequenceNumber) {
      return a.sequenceNumber - b.sequenceNumber;
    }
    const timeDiff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    if (!Number.isNaN(timeDiff) && timeDiff !== 0) {
      return timeDiff;
    }
    return a.id.localeCompare(b.id);
  });

  let rollingPrevHash: string | null = GENESIS_HASH;
  const results: AuditEntryVerification[] = [];

  for (let i = 0; i < sorted.length; i += 1) {
    const entry = sorted[i];
    const expectedSeq = i + 1;
    const expectedPrevHash = rollingPrevHash;
    const parsedTime = new Date(entry.createdAt);

    let expectedHash: string | null = null;
    let failureReason: AuditEntryFailureReason | null = null;

    if (Number.isNaN(parsedTime.getTime())) {
      failureReason = "INVALID_TIMESTAMP";
      rollingPrevHash = null;
    } else {
      expectedHash = computeAuditHash({
        ticketId: entry.ticketId,
        actorId: entry.actorId,
        prevHash: expectedPrevHash ?? entry.prevHash,
        sequenceNumber: entry.sequenceNumber,
        eventType: entry.eventType,
        payload: entry.payload ?? {},
        createdAt: entry.createdAt,
      });

      if (entry.sequenceNumber !== expectedSeq) {
        failureReason = "SEQUENCE_MISMATCH";
      } else if (i === 0 && entry.prevHash !== GENESIS_HASH) {
        failureReason = "GENESIS_MISMATCH";
      } else if (expectedPrevHash === null || entry.prevHash !== expectedPrevHash) {
        failureReason = "PREV_HASH_MISMATCH";
      } else if (entry.currentHash !== expectedHash) {
        failureReason = "HASH_MISMATCH";
      }

      rollingPrevHash = expectedHash;
    }

    results.push({
      id: entry.id,
      sequenceNumber: entry.sequenceNumber,
      eventType: entry.eventType,
      createdAt: entry.createdAt,
      valid: failureReason === null,
      failureReason,
      expectedPrevHash,
      actualPrevHash: entry.prevHash,
      expectedHash,
      actualHash: entry.currentHash,
    });
  }

  const verifiedEvents = results.filter((r) => r.valid).length;
  const firstBroken = results.find((r) => !r.valid) ?? null;
  const lastEntry = sorted[sorted.length - 1];

  return {
    ticketId,
    valid: firstBroken === null,
    totalEvents: results.length,
    verifiedEvents,
    firstBrokenSequence: firstBroken ? firstBroken.sequenceNumber : null,
    failureReason: firstBroken ? firstBroken.failureReason : null,
    latestSequence: lastEntry.sequenceNumber,
    latestHash: lastEntry.currentHash,
    entries: results,
  };
}

export function runControlledTamperSimulation(
  ticketId: string,
  entries: AuditLogRecord[],
  targetSequence?: number,
): AuditTamperSimulationResult {
  const originalResult = verifyAuditChain(ticketId, entries);
  if (entries.length === 0) {
    return {
      simulatedOnly: true,
      ticketId,
      tamperedSequence: 0,
      mutationDescription: "Tidak ada event audit untuk disimulasikan.",
      originalResult,
      tamperedResult: originalResult,
    };
  }

  const sorted = [...entries].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const target =
    (targetSequence !== undefined
      ? sorted.find((e) => e.sequenceNumber === targetSequence)
      : undefined) ??
    (sorted.length >= 2 ? sorted[1] : sorted[0]);

  const mutatedEntries: AuditLogRecord[] = sorted.map((entry) => ({
    ...entry,
    payload:
      entry.id === target.id && entry.sequenceNumber === target.sequenceNumber
        ? {
            ...(entry.payload ?? {}),
            _tamper_simulation: "payload_modified_in_memory",
          }
        : { ...(entry.payload ?? {}) },
  }));

  const tamperedResult = verifyAuditChain(ticketId, mutatedEntries);

  return {
    simulatedOnly: true,
    ticketId,
    tamperedSequence: target.sequenceNumber,
    mutationDescription: `Payload event #${target.sequenceNumber} dimodifikasi di memori tanpa mengubah hash tersimpan (simulasi aman tanpa menulis ke database).`,
    originalResult,
    tamperedResult,
  };
}
