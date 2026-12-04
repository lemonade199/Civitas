import assert from "node:assert/strict";
import {
  ALLOWED_OFFICER_TRANSITIONS,
  canTransitionStatus,
  officerNoteSchema,
  officerStatusUpdateSchema,
  officerTransferSchema,
  resolveStatusEventType,
} from "../src/lib/validations/officer.ts";

// 1. Allowed officer status transitions
assert.deepEqual(ALLOWED_OFFICER_TRANSITIONS.NEW, [
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
]);
assert.deepEqual(ALLOWED_OFFICER_TRANSITIONS.ACCEPTED, [
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
]);
assert.deepEqual(ALLOWED_OFFICER_TRANSITIONS.IN_PROGRESS, [
  "COMPLETED",
  "REJECTED",
]);
assert.deepEqual(ALLOWED_OFFICER_TRANSITIONS.COMPLETED, []);
assert.deepEqual(ALLOWED_OFFICER_TRANSITIONS.REJECTED, []);
assert.equal(canTransitionStatus("NEW", "ACCEPTED"), true);
assert.equal(canTransitionStatus("NEW", "IN_PROGRESS"), true);
assert.equal(canTransitionStatus("ACCEPTED", "COMPLETED"), true);
assert.equal(canTransitionStatus("IN_PROGRESS", "REJECTED"), true);
assert.equal(canTransitionStatus("COMPLETED", "IN_PROGRESS"), false);
assert.equal(canTransitionStatus("REJECTED", "ACCEPTED"), false);
assert.equal(canTransitionStatus("IN_PROGRESS", "NEW"), false);

// 2. Event type resolution
assert.equal(resolveStatusEventType("NEW", "ACCEPTED"), "TICKET_RECEIVED");
assert.equal(resolveStatusEventType("ACCEPTED", "COMPLETED"), "COMPLETED");
assert.equal(resolveStatusEventType("IN_PROGRESS", "REJECTED"), "REJECTED");
assert.equal(
  resolveStatusEventType("ACCEPTED", "IN_PROGRESS"),
  "STATUS_CHANGED",
);

// 3. Status update schema (COMPLETED & REJECTED require publicNote >= 5 chars)
assert.equal(
  officerStatusUpdateSchema.safeParse({
    status: "IN_PROGRESS",
    publicNote: "",
  }).success,
  true,
);
assert.equal(
  officerStatusUpdateSchema.safeParse({
    status: "COMPLETED",
    publicNote: "ok",
  }).success,
  false,
);
assert.equal(
  officerStatusUpdateSchema.safeParse({
    status: "REJECTED",
    publicNote: "   ",
  }).success,
  false,
);
assert.equal(
  officerStatusUpdateSchema.safeParse({
    status: "COMPLETED",
    publicNote: "Perbaikan lampu jalan telah selesai dilakukan.",
  }).success,
  true,
);

// 4. Note schema requires at least one non-empty note & rejects null bytes
assert.equal(
  officerNoteSchema.safeParse({ publicNote: "", internalNote: "" }).success,
  false,
);
assert.equal(
  officerNoteSchema.safeParse({
    publicNote: "",
    internalNote: "Koordinasi internal tim.",
  }).success,
  true,
);
assert.equal(
  officerNoteSchema.safeParse({
    publicNote: "Ada null\0byte",
    internalNote: "",
  }).success,
  false,
);

// 5. Transfer schema requires valid UUID + reason >= 5 chars
assert.equal(
  officerTransferSchema.safeParse({
    toAgencyId: "not-a-uuid",
    reason: "Kewenangan instansi lain",
  }).success,
  false,
);
assert.equal(
  officerTransferSchema.safeParse({
    toAgencyId: "11111111-1111-1111-1111-111111111111",
    reason: "abc",
  }).success,
  false,
);
assert.equal(
  officerTransferSchema.safeParse({
    toAgencyId: "11111111-1111-1111-1111-111111111111",
    reason: "Kewenangan teknis berada di Dinas Pekerjaan Umum.",
  }).success,
  true,
);

console.log("Sprint 3 checks passed");
