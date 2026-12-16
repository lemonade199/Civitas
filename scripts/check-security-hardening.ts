import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import {
  buildLoginEmailRateLimitKey,
  buildScopedIdempotencyKey,
  checkUntrustedProductionProxy,
  getTrustedClientIpFromHeaders,
  getSupportFingerprint,
} from "../src/lib/server/rate-limit.ts";
import {
  isPdfSafeFromCompressedStreams,
  readFormDataWithByteLimit,
  stripImageMetadata,
} from "../src/lib/server/media-sanitize.ts";
import { detectEvidenceMimeFromBytes } from "../src/lib/validations/report.ts";
import { verifyCronSecret } from "../src/lib/validations/admin.ts";
import { isSameOriginRequest } from "../src/lib/server/origin.ts";
import { fetchAllPages } from "../src/lib/server/pagination.ts";
import {
  buildSessionExpiredLoginUrl,
  fetchWithTimeout,
} from "../src/lib/client/fetch-with-timeout.ts";
import {
  getSlaBadgeVariant,
  getSlaHealthLabel,
  getSlaMetrics,
} from "../src/lib/sla.ts";

// 1. DB-SEC-02: x-real-ip & x-forwarded-for proxy trust hardening
const spoofHeaders = new Headers({
  "x-real-ip": "1.2.3.4",
  "x-forwarded-for": "5.6.7.8",
});
assert.equal(
  getTrustedClientIpFromHeaders(spoofHeaders, { NODE_ENV: "production" }),
  "unknown-ip",
);
assert.equal(
  getTrustedClientIpFromHeaders(spoofHeaders, {
    NODE_ENV: "production",
    TRUST_PROXY: "true",
  }),
  "1.2.3.4",
);

// 2. DB-SEC-03: Support fingerprint fail-closed in production & no service-role fallback
const fpReq = new Request("https://civitas.example/api/reports/CIV-2026-ABC234/support", {
  headers: { "x-vercel-forwarded-for": "203.0.113.10" },
});
assert.equal(
  getSupportFingerprint(fpReq, {
    NODE_ENV: "production",
    VERCEL: "1",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-secret-should-never-be-reused-as-hmac",
  } as NodeJS.ProcessEnv),
  null,
);
assert.equal(
  getSupportFingerprint(fpReq, {
    NODE_ENV: "production",
    VERCEL: "1",
    SUPPORT_FINGERPRINT_SECRET: "too-short-secret",
  } as NodeJS.ProcessEnv),
  null,
);
const validFp = getSupportFingerprint(fpReq, {
  NODE_ENV: "production",
  VERCEL: "1",
  SUPPORT_FINGERPRINT_SECRET: "a-very-strong-32-plus-char-fingerprint-secret",
} as NodeJS.ProcessEnv);
assert.ok(validFp && /^[0-9a-f]{64}$/.test(validFp));

// 3. DB-SEC-04: PDF /ObjStm, compressed FlateDecode stream, EXIF stripping, & chunked body cap
const objStmPdf = Buffer.from("%PDF-1.5\n1 0 obj << /Type /ObjStm >> endobj");
assert.equal(detectEvidenceMimeFromBytes(objStmPdf), null);

const compressedMalicious = deflateSync(
  Buffer.from("1 0 obj << /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>"),
);
const flatePdf = Buffer.concat([
  Buffer.from("%PDF-1.4\n1 0 obj << /Filter /FlateDecode >>\nstream\n"),
  compressedMalicious,
  Buffer.from("\nendstream\nendobj\n%%EOF"),
]);
assert.notEqual(detectEvidenceMimeFromBytes(flatePdf), null);
assert.equal(isPdfSafeFromCompressedStreams(flatePdf), false);

const compressedSafe = deflateSync(Buffer.from("BT /F1 12 Tf (Laporan Jalan) Tj ET"));
const safePdf = Buffer.concat([
  Buffer.from("%PDF-1.4\n1 0 obj << /Filter /FlateDecode >>\nstream\n"),
  compressedSafe,
  Buffer.from("\nendstream\nendobj\n%%EOF"),
]);
assert.equal(isPdfSafeFromCompressedStreams(safePdf), true);

// JPEG EXIF APP1 + COM stripping
const fakeJpegWithExif = Buffer.concat([
  Buffer.from([0xff, 0xd8]), // SOI
  Buffer.from([0xff, 0xe1, 0x00, 0x08]), // APP1 length 8
  Buffer.from("Exif\0\0", "latin1"),
  Buffer.from([0xff, 0xfe, 0x00, 0x06]), // COM length 6
  Buffer.from("GPS!", "latin1"),
  Buffer.from([0xff, 0xda, 0x00, 0x04, 0x11, 0x22, 0xff, 0xd9]), // SOS + EOI
]);
const cleanedJpeg = stripImageMetadata(fakeJpegWithExif, "image/jpeg");
assert.ok(cleanedJpeg, "Expected valid JPEG to be sanitized");
assert.equal(cleanedJpeg[0], 0xff);
assert.equal(cleanedJpeg[1], 0xd8);
assert.equal(cleanedJpeg.includes(Buffer.from("Exif")), false);
assert.equal(cleanedJpeg.includes(Buffer.from("GPS!")), false);
assert.equal(cleanedJpeg[cleanedJpeg.length - 2], 0xff);
assert.equal(cleanedJpeg[cleanedJpeg.length - 1], 0xd9);

// PNG eXIf + tEXt stripping
const pngChunk = (type: string, data: Buffer): Buffer => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  return Buffer.concat([len, Buffer.from(type, "ascii"), data, crc]);
};
const fakePng = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  pngChunk("IHDR", Buffer.alloc(13)),
  pngChunk("eXIf", Buffer.from("secret-gps-exif")),
  pngChunk("tEXt", Buffer.from("Author\0Phone")),
  pngChunk("IDAT", Buffer.from([1, 2, 3, 4])),
  pngChunk("IEND", Buffer.alloc(0)),
]);
const cleanedPng = stripImageMetadata(fakePng, "image/png");
assert.ok(cleanedPng, "Expected valid PNG to be sanitized");
assert.equal(cleanedPng.includes(Buffer.from("secret-gps-exif")), false);
assert.equal(cleanedPng.includes(Buffer.from("Author")), false);
assert.equal(cleanedPng.includes(Buffer.from("IHDR")), true);
assert.equal(cleanedPng.includes(Buffer.from("IDAT")), true);
assert.equal(cleanedPng.includes(Buffer.from("IEND")), true);

// WebP EXIF stripping
const vp8xData = Buffer.alloc(10);
vp8xData[0] = 0x08; // EXIF bit set
const webpBody = Buffer.concat([
  Buffer.from("VP8X", "ascii"),
  Buffer.from([10, 0, 0, 0]),
  vp8xData,
  Buffer.from("EXIF", "ascii"),
  Buffer.from([6, 0, 0, 0]),
  Buffer.from("GPSDAT"),
  Buffer.from("VP8 ", "ascii"),
  Buffer.from([4, 0, 0, 0]),
  Buffer.from([1, 2, 3, 4]),
]);
const webpHeader = Buffer.alloc(12);
webpHeader.write("RIFF", 0, "ascii");
webpHeader.writeUInt32LE(4 + webpBody.length, 4);
webpHeader.write("WEBP", 8, "ascii");
const fakeWebp = Buffer.concat([webpHeader, webpBody]);
const cleanedWebp = stripImageMetadata(fakeWebp, "image/webp");
assert.ok(cleanedWebp, "Expected valid WebP to be sanitized");
assert.equal(cleanedWebp.includes(Buffer.from("GPSDAT")), false);
assert.equal(cleanedWebp.includes(Buffer.from("VP8 ")), true);
assert.equal(cleanedWebp[20] & 0x0c, 0);

// Fail-closed on malformed/truncated chunks (WebP, JPEG, PNG)
const malformedWebp = Buffer.concat([
  webpHeader,
  Buffer.from("EXIF", "ascii"),
  Buffer.from([6, 0, 0, 0]),
  Buffer.from("GPSDAT"),
  Buffer.from("VP8 ", "ascii"),
  Buffer.from([0x0f, 0x27, 0x00, 0x00]), // chunkSize = 9999 (truncated)
  Buffer.from([1, 2]),
]);
assert.equal(stripImageMetadata(malformedWebp, "image/webp"), null);

const malformedJpeg = Buffer.concat([
  Buffer.from([0xff, 0xd8]),
  Buffer.from([0xff, 0xe1, 0x00, 0x08]),
  Buffer.from("Exif\0\0", "latin1"),
  Buffer.from([0xff, 0xe0, 0x05, 0x00]), // truncated APP0 length
  Buffer.from([1, 2]),
]);
assert.equal(stripImageMetadata(malformedJpeg, "image/jpeg"), null);

const malformedPng = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  pngChunk("IHDR", Buffer.alloc(13)),
  pngChunk("eXIf", Buffer.from("secret-gps-exif")),
  Buffer.from([0x00, 0x00, 0x10, 0x00]), // truncated IDAT length = 4096
  Buffer.from("IDAT"),
  Buffer.from([1, 2, 3, 4]),
]);
assert.equal(stripImageMetadata(malformedPng, "image/png"), null);

// Chunked stream byte limit without Content-Length
const oversizedStream = new ReadableStream<Uint8Array>({
  start(controller) {
    controller.enqueue(new Uint8Array(600));
    controller.enqueue(new Uint8Array(600));
    controller.close();
  },
});
const chunkedReq = new Request("http://localhost/api/reports", {
  method: "POST",
  headers: { "content-type": "multipart/form-data; boundary=x" },
  body: oversizedStream,
  duplex: "half",
} as RequestInit);
const limitRes = await readFormDataWithByteLimit(chunkedReq, 1024);
assert.equal(limitRes.ok, false);
if (!limitRes.ok) {
  assert.equal(limitRes.status, 413);
}

// 4. DB-SEC-05: Cron secret requires >= 32 chars
assert.equal(
  verifyCronSecret("Bearer short-23-char-secret", "short-23-char-secret"),
  false,
);
assert.equal(
  verifyCronSecret(
    "Bearer 12345678901234567890123456789012",
    "12345678901234567890123456789012",
  ),
  true,
);

// 5. DB-SEC-10: Production CSRF ignores untrusted Host when NEXT_PUBLIC_APP_URL is set
assert.equal(
  isSameOriginRequest(
    new Request("https://civitas.go.id/api/reports", {
      method: "POST",
      headers: {
        host: "evil.example",
        origin: "https://evil.example",
      },
    }),
    {
      NODE_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://civitas.go.id",
    } as NodeJS.ProcessEnv,
  ),
  false,
);

// 6. Verify migration 0007 SQL constructs exist
const migSql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/202612050007_audit_security_hardening.sql",
  ),
  "utf8",
);
for (const expected of [
  "check_rate_limit_atomic",
  "idx_tickets_updated_at_desc",
  "idx_ticket_events_first_response",
  "idx_tickets_escalated_order",
  "idx_tickets_open_created_desc",
  "idx_audit_logs_created_at_desc",
  "idx_audit_logs_actor_id",
  "IS NOT DISTINCT FROM OLD.updated_at",
  "Target agency is inactive",
  "role = 'ADMIN' AND agency_id IS NULL",
]) {
  assert.ok(migSql.includes(expected), `Missing SQL construct: ${expected}`);
}

// 7. CRIT-01: fetchAllPages prevents silent PostgREST 1000-row truncation
const dataset2350 = Array.from({ length: 2350 }, (_, idx) => idx + 1);
let callsMulti = 0;
const resMulti = await fetchAllPages<number>(async (from, to) => {
  callsMulti += 1;
  return { data: dataset2350.slice(from, to + 1), error: null };
});
assert.equal(resMulti.error, null);
assert.equal(resMulti.truncated, false);
assert.equal(resMulti.data.length, 2350);
assert.equal(callsMulti, 3);

const dataset2000 = Array.from({ length: 2000 }, (_, idx) => idx + 1);
const resExact = await fetchAllPages<number>(async (from, to) => ({
  data: dataset2000.slice(from, to + 1),
  error: null,
}));
assert.equal(resExact.error, null);
assert.equal(resExact.truncated, false);
assert.equal(resExact.data.length, 2000);

const resCapped = await fetchAllPages<number>(
  async (from, to) => ({
    data: dataset2350.slice(from, to + 1),
    error: null,
  }),
  { maxRows: 2000 },
);
assert.equal(resCapped.error, null);
assert.equal(resCapped.data.length, 2000);
assert.equal(resCapped.truncated, true);

const resErr = await fetchAllPages<number>(async (from, to) => {
  if (from > 0) return { data: null, error: { message: "db error" } };
  return { data: dataset2350.slice(from, to + 1), error: null };
});
assert.ok(resErr.error);
assert.equal(resErr.data.length, 0);

// 8. HIGH-02: Verify migration 0008 rate_limits index & bounded pruning
const mig0008Sql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/202612050008_rate_limits_pruning.sql",
  ),
  "utf8",
);
for (const expected of [
  "idx_rate_limits_window_start",
  "prune_expired_rate_limits",
  "SET search_path = public",
  "REVOKE ALL ON FUNCTION public.prune_expired_rate_limits",
  "GRANT EXECUTE ON FUNCTION public.prune_expired_rate_limits",
  "PERFORM public.prune_expired_rate_limits",
  "CREATE OR REPLACE FUNCTION public.set_updated_at()",
]) {
  assert.ok(
    mig0008Sql.includes(expected),
    `Missing migration 0008 SQL construct: ${expected}`,
  );
}

// MED-01: set_updated_at() in both 0007 and 0008 must set search_path = public
const setUpdatedAtPattern =
  /CREATE OR REPLACE FUNCTION public\.set_updated_at\(\)[\s\S]*?SET search_path = public[\s\S]*?AS \$\$/i;
assert.match(migSql, setUpdatedAtPattern);
assert.match(mig0008Sql, setUpdatedAtPattern);

// 9. HIGH-01: Verify broken signOut(uuid) removed & session revocation RPC wired
const userPatchSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/admin/users/[id]/route.ts"),
  "utf8",
);
assert.equal(userPatchSrc.includes("admin.auth.admin.signOut("), false);
assert.ok(userPatchSrc.includes("admin_revoke_user_sessions"));

const mig0009Sql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/202612050009_revoke_user_sessions.sql",
  ),
  "utf8",
);
for (const expected of [
  "admin_revoke_user_sessions",
  "SET search_path = public, auth",
  "REVOKE ALL ON FUNCTION public.admin_revoke_user_sessions",
  "GRANT EXECUTE ON FUNCTION public.admin_revoke_user_sessions",
]) {
  assert.ok(
    mig0009Sql.includes(expected),
    `Missing migration 0009 SQL construct: ${expected}`,
  );
}

// 10. HIGH-04: All login, public read, admin, and officer routes use distributed rate limiting
for (const relPath of [
  "src/app/login/actions.ts",
  "src/app/api/reports/[code]/route.ts",
  "src/app/api/reports/[code]/verify-audit/route.ts",
  "src/app/api/transparency/route.ts",
  "src/app/report/success/page.tsx",
  "src/app/track/[code]/page.tsx",
  "src/lib/server/admin.ts",
  "src/app/api/officer/tickets/[id]/evidence/route.ts",
  "src/app/api/officer/tickets/[id]/notes/route.ts",
  "src/app/api/officer/tickets/[id]/status/route.ts",
  "src/app/api/officer/tickets/[id]/transfer/route.ts",
]) {
  const src = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
  assert.ok(
    src.includes("checkDistributedRateLimit"),
    `Expected checkDistributedRateLimit in ${relPath}`,
  );
  assert.equal(
    /\bcheckRateLimit\(/.test(src),
    false,
    `Unexpected direct in-memory checkRateLimit() in ${relPath}`,
  );
}

// MED-02: Non-Flate filters & comment stream desync blocked
for (const filterName of ["ASCIIHexDecode", "ASCII85Decode", "LZWDecode"]) {
  const blockedFilterPdf = Buffer.from(
    `%PDF-1.4\n1 0 obj << /Filter /${filterName} >>\nstream\n41\nendstream`,
  );
  assert.equal(detectEvidenceMimeFromBytes(blockedFilterPdf), null);
}

const commentDesyncPdf = Buffer.concat([
  Buffer.from("%PDF-1.4\n% decoy stream\n1 0 obj << /Filter /FlateDecode >>\nstream\n"),
  compressedMalicious,
  Buffer.from("\nendstream\nendobj\n%%EOF"),
]);
assert.equal(isPdfSafeFromCompressedStreams(commentDesyncPdf), false);

// MED-03: Middleware must not sign out active staff on transient profiles lookup error
const middlewareSrc = fs.readFileSync(
  path.join(process.cwd(), "src/lib/supabase/middleware.ts"),
  "utf8",
);
assert.ok(middlewareSrc.includes("error: profileError"));
assert.ok(middlewareSrc.includes("!profileLookupFailed"));

// LOW-02: next.config.ts derives images.remotePatterns hostname from NEXT_PUBLIC_SUPABASE_URL
const nextCfgSrc = fs.readFileSync(
  path.join(process.cwd(), "next.config.ts"),
  "utf8",
);
assert.ok(nextCfgSrc.includes("hostname: supabaseConfig.hostname"));
assert.ok(nextCfgSrc.includes("protocol: supabaseConfig.protocol"));

// LOW-03: Progressive JPEG inter-scan metadata & post-EOI trailing bytes stripped
const progressiveJpeg = Buffer.concat([
  Buffer.from([0xff, 0xd8]), // SOI
  Buffer.from([0xff, 0xda, 0x00, 0x04, 0x11, 0x22]), // SOS #1 header
  Buffer.from([0xaa, 0xff, 0x00, 0xbb, 0xff, 0xd0, 0xcc]), // scan #1 with byte-stuffing & RST0
  Buffer.from([0xff, 0xe1, 0x00, 0x08]), // inter-scan APP1 Exif
  Buffer.from("Exif\0\0", "latin1"),
  Buffer.from([0xff, 0xda, 0x00, 0x04, 0x33, 0x44]), // SOS #2 header
  Buffer.from([0xdd, 0xee]), // scan #2
  Buffer.from([0xff, 0xd9]), // EOI
  Buffer.from("TRAILING_PAYLOAD_AFTER_EOI", "latin1"),
]);
const cleanedProgJpeg = stripImageMetadata(progressiveJpeg, "image/jpeg");
assert.ok(cleanedProgJpeg, "Expected valid progressive JPEG to be sanitized");
assert.equal(cleanedProgJpeg.includes(Buffer.from("Exif")), false);
assert.equal(
  cleanedProgJpeg.includes(Buffer.from("TRAILING_PAYLOAD_AFTER_EOI")),
  false,
);
assert.equal(cleanedProgJpeg.includes(Buffer.from([0xaa, 0xff, 0x00, 0xbb])), true);
assert.equal(cleanedProgJpeg.includes(Buffer.from([0xdd, 0xee])), true);
assert.equal(cleanedProgJpeg[cleanedProgJpeg.length - 2], 0xff);
assert.equal(cleanedProgJpeg[cleanedProgJpeg.length - 1], 0xd9);

// HIGH-03: Agency deactivation guards active officers & last active agency; officer deactivation avoids 404 deadlock
const agencyPatchSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/admin/agencies/[id]/route.ts"),
  "utf8",
);
assert.ok(agencyPatchSrc.includes("ACTIVE_OFFICERS"));
assert.ok(agencyPatchSrc.includes("LAST_ACTIVE_AGENCY"));
assert.ok(userPatchSrc.includes("nextIsActive || agencyChanged"));

// HIGH-05: Officer portal & Public tracking propagate runtime slaMode to getSlaMetrics / SlaBadge
for (const relPath of [
  "src/lib/server/officer.ts",
  "src/app/officer/officer-dashboard-view.tsx",
  "src/app/officer/tickets/officer-tickets-view.tsx",
  "src/app/officer/tickets/[id]/officer-ticket-detail-view.tsx",
  "src/app/track/[code]/track-detail-view.tsx",
]) {
  const src = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
  assert.ok(
    src.includes("slaMode"),
    `Expected slaMode propagation in ${relPath}`,
  );
}

// MED-04: Atomic last-active-ADMIN protection via FOR UPDATE RPC
const med04MigrationSql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/202612050010_protect_last_active_admin.sql",
  ),
  "utf8",
);
assert.ok(med04MigrationSql.includes("admin_update_profile_atomic"));
assert.ok(med04MigrationSql.includes("FOR UPDATE"));
assert.ok(med04MigrationSql.includes("LAST_ADMIN"));
assert.ok(med04MigrationSql.includes("SET search_path = public"));
assert.ok(med04MigrationSql.includes("REVOKE ALL"));
assert.ok(
  med04MigrationSql.includes("GRANT EXECUTE") &&
    med04MigrationSql.includes("TO service_role"),
);
assert.ok(userPatchSrc.includes('admin.rpc(\n    "admin_update_profile_atomic"'));
assert.ok(userPatchSrc.includes('"LAST_ADMIN"'));

// MED-05: Server-side Idempotency-Key deduplication on POST /api/reports
const med05MigrationSql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/202612050011_report_idempotency.sql",
  ),
  "utf8",
);
assert.ok(med05MigrationSql.includes("tickets_idempotency_key_unique_idx"));
assert.ok(med05MigrationSql.includes("p_idempotency_key"));
assert.ok(med05MigrationSql.includes("SET search_path = public"));
assert.ok(med05MigrationSql.includes("REVOKE ALL"));
assert.ok(
  med05MigrationSql.includes("GRANT EXECUTE") &&
    med05MigrationSql.includes("TO service_role"),
);
const reportsPostSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/reports/route.ts"),
  "utf8",
);
assert.ok(reportsPostSrc.includes("Idempotency-Key"));
assert.ok(reportsPostSrc.includes("p_idempotency_key"));
assert.ok(reportsPostSrc.includes("Idempotent-Replayed"));
const reportFormSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/report/report-form.tsx"),
  "utf8",
);
assert.ok(reportFormSrc.includes("Idempotency-Key"));

// LOW-04: Minor API consistency (triage rule reactivation check, 415 status, no-store on support)
const triageRulePatchSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/admin/triage-rules/[id]/route.ts"),
  "utf8",
);
assert.ok(triageRulePatchSrc.includes("parsed.data.isActive === true"));
assert.ok(triageRulePatchSrc.includes("agency.is_active"));

const auditVerifySrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/admin/audit-logs/verify/route.ts"),
  "utf8",
);
assert.ok(auditVerifySrc.includes("status: 415"));

const supportPostSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/reports/[code]/support/route.ts"),
  "utf8",
);
assert.ok(supportPostSrc.includes('"Cache-Control": "no-store"'));

// HIGH-07: RootLayout must not wrap the app in unused CivitasProvider or bundle mock-data
const rootLayoutSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/layout.tsx"),
  "utf8",
);
assert.equal(rootLayoutSrc.includes("CivitasProvider"), false);
assert.equal(rootLayoutSrc.includes("civitas-context"), false);
assert.equal(rootLayoutSrc.includes("mock-data"), false);

// HIGH-08: 401 session expiry handling & fetch timeout across all 9 staff views
assert.equal(typeof fetchWithTimeout, "function");
assert.equal(
  buildSessionExpiredLoginUrl("/admin/users?page=2"),
  "/login?next=%2Fadmin%2Fusers%3Fpage%3D2&error=session_expired",
);
assert.equal(
  buildSessionExpiredLoginUrl("//evil.com"),
  "/login?error=session_expired",
);
assert.equal(
  buildSessionExpiredLoginUrl("https://evil.com"),
  "/login?error=session_expired",
);

const loginFormSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/login/login-form.tsx"),
  "utf8",
);
assert.ok(loginFormSrc.includes("session_expired"));

for (const relPath of [
  "src/app/officer/tickets/[id]/officer-ticket-detail-view.tsx",
  "src/app/admin/agencies/admin-agencies-view.tsx",
  "src/app/admin/audit-logs/admin-audit-logs-view.tsx",
  "src/app/admin/escalations/admin-escalations-view.tsx",
  "src/app/admin/settings/admin-settings-view.tsx",
  "src/app/admin/sla/admin-sla-view.tsx",
  "src/app/admin/tickets/admin-tickets-view.tsx",
  "src/app/admin/triage-rules/admin-triage-rules-view.tsx",
  "src/app/admin/users/admin-users-view.tsx",
]) {
  const src = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
  assert.ok(
    src.includes("staffFetch"),
    `Expected staffFetch in ${relPath}`,
  );
  assert.equal(
    src.includes("await fetch("),
    false,
    `Unexpected bare await fetch( in ${relPath}`,
  );
}

// MED-06: Public report & track views use fetchWithTimeout (no bare await fetch)
for (const relPath of [
  "src/app/report/report-form.tsx",
  "src/app/track/[code]/track-detail-view.tsx",
]) {
  const src = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
  assert.ok(
    src.includes("fetchWithTimeout"),
    `Expected fetchWithTimeout in ${relPath}`,
  );
  assert.equal(
    src.includes("await fetch("),
    false,
    `Unexpected bare await fetch( in ${relPath}`,
  );
}

const originalGlobalFetch = globalThis.fetch;
globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    const sig = init?.signal;
    if (sig?.aborted) {
      reject(new DOMException("The operation was aborted.", "AbortError"));
      return;
    }
    sig?.addEventListener(
      "abort",
      () => {
        reject(new DOMException("The operation was aborted.", "AbortError"));
      },
      { once: true },
    );
  })) as typeof globalThis.fetch;

try {
  await assert.rejects(
    () => fetchWithTimeout("http://localhost/hang", { timeoutMs: 25 }),
    (err: unknown) => err instanceof Error && err.name === "AbortError",
  );
} finally {
  globalThis.fetch = originalGlobalFetch;
}

// MED-07: Triage delete confirmation, inactive agency option in edit selects, and useRef submit guards
const triageRulesViewSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/admin/triage-rules/admin-triage-rules-view.tsx"),
  "utf8",
);
assert.ok(triageRulesViewSrc.includes("deletingRule"));
assert.ok(triageRulesViewSrc.includes("(Nonaktif)"));
assert.ok(triageRulesViewSrc.includes("busyRef"));

const adminTicketsViewSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/admin/tickets/admin-tickets-view.tsx"),
  "utf8",
);
assert.ok(adminTicketsViewSrc.includes("(Nonaktif)"));
assert.ok(adminTicketsViewSrc.includes("busyRef"));

const adminUsersViewSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/admin/users/admin-users-view.tsx"),
  "utf8",
);
assert.ok(adminUsersViewSrc.includes("(Nonaktif)"));
assert.ok(adminUsersViewSrc.includes("busyRef"));

const officerDetailViewSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/officer/tickets/[id]/officer-ticket-detail-view.tsx"),
  "utf8",
);
assert.ok(officerDetailViewSrc.includes("busyRef"));

// MED-08: Demo Tailwind tokens/crypto guard, audit logs pagination, CRON copy, TableCell layout, officer boundaries
const demoViewSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/demo/demo-portal-view.tsx"),
  "utf8",
);
assert.equal(demoViewSrc.includes("border-warning"), false);
assert.equal(demoViewSrc.includes("bg-warning"), false);
assert.equal(demoViewSrc.includes("text-success"), false);
assert.equal(demoViewSrc.includes("border-success"), false);
assert.equal(demoViewSrc.includes("bg-success"), false);
assert.ok(demoViewSrc.includes("!crypto.subtle"));

const auditLogsViewSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/admin/audit-logs/admin-audit-logs-view.tsx"),
  "utf8",
);
assert.ok(auditLogsViewSrc.includes("visibleCount"));
assert.ok(auditLogsViewSrc.includes("Tampilkan 80 Berikutnya"));

const adminSettingsViewSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/admin/settings/admin-settings-view.tsx"),
  "utf8",
);
assert.ok(adminSettingsViewSrc.includes("minimal 32 karakter"));
assert.equal(adminSettingsViewSrc.includes("minimal 8 karakter"), false);

assert.equal(triageRulesViewSrc.includes('<TableCell className="flex'), false);
assert.ok(
  fs.existsSync(path.join(process.cwd(), "src/app/officer/loading.tsx")),
);
assert.ok(
  fs.existsSync(path.join(process.cwd(), "src/app/officer/error.tsx")),
);

// HIGH-09: HTTP contract suite & opt-in live Supabase RLS verification scripts registered
assert.ok(
  fs.existsSync(path.join(process.cwd(), "scripts/check-http-contracts.ts")),
);
assert.ok(
  fs.existsSync(path.join(process.cwd(), "scripts/check-live-supabase.ts")),
);
const pkgJson = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8"),
) as { scripts?: Record<string, string> };
assert.ok(pkgJson.scripts?.["test:http"]?.includes("check-http-contracts.ts"));
assert.ok(pkgJson.scripts?.["test:live"]?.includes("check-live-supabase.ts"));

// AUD-01: Auth vs DB split-brain rollback & explicit error/warning handling in PATCH /api/admin/users/[id]
assert.ok(userPatchSrc.includes("rollbackProfile"));
assert.ok(userPatchSrc.includes("status: 502"));
assert.ok(userPatchSrc.includes("warning:"));
assert.ok(adminUsersViewSrc.includes("json?.warning"));

// AUD-02: Atomic 10-completion-evidence cap inside officer_add_evidence_atomic + Storage cleanup
const aud02MigrationSql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/202612050012_evidence_limit_atomic.sql",
  ),
  "utf8",
);
assert.ok(aud02MigrationSql.includes("officer_add_evidence_atomic"));
assert.ok(aud02MigrationSql.includes("FOR UPDATE"));
assert.ok(aud02MigrationSql.includes("LIMIT_EXCEEDED"));
assert.ok(aud02MigrationSql.includes("SET search_path = public"));
assert.ok(aud02MigrationSql.includes("REVOKE ALL"));
assert.ok(
  aud02MigrationSql.includes("GRANT EXECUTE") &&
    aud02MigrationSql.includes("TO service_role"),
);
const officerEvidenceRouteSrc = fs.readFileSync(
  path.join(
    process.cwd(),
    "src/app/api/officer/tickets/[id]/evidence/route.ts",
  ),
  "utf8",
);
assert.ok(officerEvidenceRouteSrc.includes('"LIMIT_EXCEEDED"'));

// AUD-04: busyRef double-submit guard on remaining 5 Admin views
for (const relPath of [
  "src/app/admin/agencies/admin-agencies-view.tsx",
  "src/app/admin/audit-logs/admin-audit-logs-view.tsx",
  "src/app/admin/escalations/admin-escalations-view.tsx",
  "src/app/admin/settings/admin-settings-view.tsx",
  "src/app/admin/sla/admin-sla-view.tsx",
]) {
  const src = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
  assert.ok(src.includes("busyRef"), `Expected busyRef in ${relPath}`);
}

// DB-SEC-05: No direct authenticated FOR ALL write policies & revoke direct table writes
const revokeDirectWritesSql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/202612120014_revoke_direct_authenticated_writes.sql",
  ),
  "utf8",
);
for (const expectedSnippet of [
  "DROP POLICY IF EXISTS agencies_admin_all",
  "DROP POLICY IF EXISTS profiles_admin_all",
  "DROP POLICY IF EXISTS triage_rules_admin_all",
  "DROP POLICY IF EXISTS system_settings_admin_all",
  "REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public",
  "FROM PUBLIC, anon, authenticated",
]) {
  assert.ok(
    revokeDirectWritesSql.includes(expectedSnippet),
    `Expected ${expectedSnippet} in 202612120014_revoke_direct_authenticated_writes.sql`,
  );
}

// DB-SEC-06: Atomic agency update & deactivation RPC with FOR UPDATE locking
const atomicAgencySql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/202612120015_admin_update_agency_atomic.sql",
  ),
  "utf8",
);
for (const expectedSnippet of [
  "admin_update_agency_atomic",
  "FOR UPDATE",
  "OPEN_TICKETS",
  "ACTIVE_OFFICERS",
  "LAST_ACTIVE_AGENCY",
  "SET search_path = public",
  "REVOKE ALL",
  "GRANT EXECUTE",
  "TO service_role",
]) {
  assert.ok(
    atomicAgencySql.includes(expectedSnippet),
    `Expected ${expectedSnippet} in 202612120015_admin_update_agency_atomic.sql`,
  );
}
assert.ok(agencyPatchSrc.includes("admin_update_agency_atomic"));
assert.ok(agencyPatchSrc.includes("LAST_ACTIVE_AGENCY"));

assert.equal(
  checkUntrustedProductionProxy({ NODE_ENV: "production" }),
  true,
);
assert.equal(
  checkUntrustedProductionProxy({ NODE_ENV: "production", VERCEL: "1" }),
  false,
);
assert.equal(
  checkUntrustedProductionProxy({ NODE_ENV: "production", TRUST_PROXY: "true" }),
  false,
);
assert.equal(
  checkUntrustedProductionProxy({
    NODE_ENV: "production",
    TRUST_CLOUDFLARE_PROXY: "true",
  }),
  false,
);
assert.equal(
  checkUntrustedProductionProxy({ NODE_ENV: "development" }),
  false,
);

const rejectedSla = getSlaMetrics(
  {
    status: "REJECTED",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T02:00:00.000Z",
    slaDeadline: "2026-12-01T04:00:00.000Z",
    slaDurationMinutes: 240,
    completedAt: "2026-12-01T02:00:00.000Z",
  },
  Date.parse("2026-12-01T03:00:00.000Z"),
);
assert.equal(rejectedSla.health, "REJECTED");
assert.equal(getSlaHealthLabel("REJECTED"), "Laporan Ditolak");
assert.equal(getSlaBadgeVariant("REJECTED"), "secondary");

const idempIp1 = new Headers({ "x-vercel-forwarded-for": "203.0.113.10" });
const idempIp2 = new Headers({ "x-vercel-forwarded-for": "203.0.113.11" });
const scopedA = buildScopedIdempotencyKey("predictable-key-1234", idempIp1, {
  NODE_ENV: "production",
  VERCEL: "1",
});
const scopedA2 = buildScopedIdempotencyKey("predictable-key-1234", idempIp1, {
  NODE_ENV: "production",
  VERCEL: "1",
});
const scopedB = buildScopedIdempotencyKey("predictable-key-1234", idempIp2, {
  NODE_ENV: "production",
  VERCEL: "1",
});
const scopedC = buildScopedIdempotencyKey("other-key-56789012", idempIp1, {
  NODE_ENV: "production",
  VERCEL: "1",
});
assert.match(scopedA, /^[0-9a-f]{64}$/);
assert.equal(scopedA, scopedA2);
assert.notEqual(scopedA, scopedB);
assert.notEqual(scopedA, scopedC);

const loginKey1 = buildLoginEmailRateLimitKey(" Admin@Civitas.id ", idempIp1, {
  NODE_ENV: "production",
  VERCEL: "1",
});
const loginKey2 = buildLoginEmailRateLimitKey("admin@civitas.id", idempIp1, {
  NODE_ENV: "production",
  VERCEL: "1",
});
const loginKeyOtherIp = buildLoginEmailRateLimitKey(
  "admin@civitas.id",
  idempIp2,
  {
    NODE_ENV: "production",
    VERCEL: "1",
  },
);
assert.match(loginKey1, /^login-email:[0-9a-f]{64}:[0-9a-f]{64}$/);
assert.equal(loginKey1.includes("admin@civitas.id"), false);
assert.equal(loginKey1, loginKey2);
assert.notEqual(loginKey1, loginKeyOtherIp);

const revokeSignalSql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/202612120016_revoke_sessions_privilege_signal.sql",
  ),
  "utf8",
);
assert.ok(revokeSignalSql.includes("RETURN -1;"));
assert.ok(revokeSignalSql.includes("insufficient_privilege"));
assert.ok(userPatchSrc.includes("revokedCount === -1"));

assert.equal(
  isPdfSafeFromCompressedStreams(
    Buffer.from("%PDF-1.4\n1 0 obj << /Filter [/FlateDecode /FlateDecode] >> endobj"),
  ),
  false,
);
const nextConfigSrc = fs.readFileSync(
  path.join(process.cwd(), "next.config.ts"),
  "utf8",
);
assert.ok(nextConfigSrc.includes("/api/admin/:path*"));
assert.ok(nextConfigSrc.includes("/api/cron/:path*"));

const evidenceCapSql = fs.readFileSync(
  path.join(
    process.cwd(),
    "supabase/migrations/202612120017_evidence_size_cap_and_profile_agency_check.sql",
  ),
  "utf8",
);
assert.ok(evidenceCapSql.includes("ticket_evidence_file_size_cap_check"));
assert.ok(evidenceCapSql.includes("4194304"));
assert.ok(evidenceCapSql.includes("INACTIVE_AGENCY"));

// /api/fe per-ticket agency scoping & public audit redaction
const feAdapterSrc = fs.readFileSync(
  path.join(process.cwd(), "src/lib/server/fe-adapter.ts"),
  "utf8",
);
assert.ok(feAdapterSrc.includes("export function canStaffViewTicketPrivateData("));
assert.ok(feAdapterSrc.includes("export function pickPublicAuditPayload("));
assert.ok(feAdapterSrc.includes("authorizedTicketIds"));
assert.ok(feAdapterSrc.includes("pickPublicAuditPayload(payloadObj)"));

const feTicketsRouteSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/fe/tickets/route.ts"),
  "utf8",
);
assert.ok(feTicketsRouteSrc.includes("if (!staff.agencyId)"));
assert.ok(feTicketsRouteSrc.includes("return feJson([], 200, request)"));

const feAuditEventsRouteSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/fe/audit-events/route.ts"),
  "utf8",
);
assert.ok(feAuditEventsRouteSrc.includes("allowedTicketIds"));
assert.ok(feAuditEventsRouteSrc.includes("agencyMap"));

const feTrackRouteSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/fe/tickets/track/[code]/route.ts"),
  "utf8",
);
assert.ok(feTrackRouteSrc.includes("ticketRow.agency_id"));

// /api/fe MEDIUM hardening: passwords, rate limits, attachment sanitization, CORS, Cache-Control
const feUsersRouteSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/fe/users/route.ts"),
  "utf8",
);
assert.equal(feUsersRouteSrc.includes("civitas123"), false);

const feChangePwSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/fe/auth/change-password/route.ts"),
  "utf8",
);
assert.ok(feChangePwSrc.includes("newPassword.length < 8"));
assert.ok(feChangePwSrc.includes("checkDistributedRateLimit("));

const feLoginSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/fe/auth/login/route.ts"),
  "utf8",
);
assert.ok(feLoginSrc.includes("checkDistributedRateLimit("));

const feForgotPwSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/fe/auth/forgot-password/route.ts"),
  "utf8",
);
assert.ok(feForgotPwSrc.includes("checkDistributedRateLimit("));

assert.ok(feTicketsRouteSrc.includes("checkDistributedRateLimit("));
assert.ok(feTicketsRouteSrc.includes("sanitizeFeAttachment("));

const feSupportSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/fe/tickets/[id]/support/route.ts"),
  "utf8",
);
assert.ok(feSupportSrc.includes("checkDistributedRateLimit("));
assert.ok(feSupportSrc.includes("support_ticket_atomic"));

assert.ok(feAdapterSrc.includes("export function sanitizeFeAttachment("));
assert.ok(feAdapterSrc.includes("getAllowedOrigins("));
assert.equal(feAdapterSrc.includes("Access-Control-Allow-Credentials"), false);
assert.ok(nextConfigSrc.includes("/api/fe/:path*"));

// /api/fe Pass-2 MEDIUM hardening: rate-limit public GET routes & bound audit-events query
assert.ok(feAuditEventsRouteSrc.includes("checkDistributedRateLimit("));
assert.ok(feAuditEventsRouteSrc.includes('.in("id", uniqueTicketIds)'));
assert.ok(feTicketsRouteSrc.includes("fe-tickets-list"));
assert.ok(feTrackRouteSrc.includes("checkDistributedRateLimit("));
assert.ok(feTrackRouteSrc.includes("TRACKING_CODE_REGEX"));

// /api/fe Pass-2 LOW hardening: Auth ban/revoke parity & per-email login rate limit
const feUserToggleSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/fe/users/[id]/toggle/route.ts"),
  "utf8",
);
assert.ok(feUserToggleSrc.includes("admin_update_profile_atomic"));
assert.ok(feUserToggleSrc.includes("ban_duration"));
assert.ok(feUserToggleSrc.includes("admin_revoke_user_sessions"));
assert.ok(feLoginSrc.includes("buildLoginEmailRateLimitKey"));
assert.ok(feLoginSrc.includes("checkDistributedRateLimitByKey"));

// Google reCAPTCHA v2 server-side enforcement & CSP
const recaptchaSrc = fs.readFileSync(
  path.join(process.cwd(), "src/lib/server/recaptcha.ts"),
  "utf8",
);
assert.ok(recaptchaSrc.includes("https://www.google.com/recaptcha/api/siteverify"));
assert.ok(feLoginSrc.includes("verifyRecaptchaToken("));

const loginActionsSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/login/actions.ts"),
  "utf8",
);
assert.ok(loginActionsSrc.includes("verifyRecaptchaToken("));
assert.ok(nextConfigSrc.includes("https://www.google.com/recaptcha/"));

const coreReportsSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/reports/route.ts"),
  "utf8",
);
assert.ok(coreReportsSrc.includes("verifyRecaptchaToken("));
assert.ok(feTicketsRouteSrc.includes("verifyRecaptchaToken("));

console.log("Security hardening checks passed.");
