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
