import { createHash } from "node:crypto";

export const GENESIS_HASH = "0".repeat(64);

export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(",")}]`;
  }

  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const entries = sortedKeys
    .filter((key) => record[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${canonicalizeJson(record[key])}`);

  return `{${entries.join(",")}}`;
}

export function computeAuditHash(input: {
  prevHash: string;
  sequenceNumber: number;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}): string {
  const canonical = canonicalizeJson({
    prevHash: input.prevHash,
    sequenceNumber: input.sequenceNumber,
    eventType: input.eventType,
    payload: input.payload,
    createdAt: input.createdAt,
  });

  return createHash("sha256").update(canonical).digest("hex");
}
