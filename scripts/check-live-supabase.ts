import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocalIfPresent(): void {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocalIfPresent();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const allowSkip = process.argv.includes("--allow-skip");

  if (!url || !anonKey || !serviceKey) {
    const msg =
      "Live Supabase integration checks skipped/blocked: set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local or environment.";
    if (allowSkip) {
      console.log(msg);
      return;
    }
    console.error(msg);
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const anon = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Verify core schema & migrations 0001-0011 columns via service_role
  for (const table of [
    "agencies",
    "triage_rules",
    "tickets",
    "ticket_reporters",
    "ticket_evidence",
    "ticket_events",
    "ticket_transfers",
    "audit_logs",
    "profiles",
    "system_settings",
    "rate_limits",
  ]) {
    const { error } = await admin.from(table).select("*").limit(1);
    assert.equal(error, null, `Expected service_role read on ${table}`);
  }

  const { error: idempColErr } = await admin
    .from("tickets")
    .select("id, idempotency_key")
    .limit(1);
  assert.equal(
    idempColErr,
    null,
    "Expected tickets.idempotency_key column from migration 0011",
  );

  // 2. Verify anon cannot read PII or internal tables
  for (const restrictedTable of [
    "ticket_reporters",
    "profiles",
    "rate_limits",
  ]) {
    const { data, error } = await anon.from(restrictedTable).select("*").limit(1);
    const deniedOrEmpty =
      Boolean(error) || (Array.isArray(data) && data.length === 0);
    assert.ok(
      deniedOrEmpty,
      `Expected anon read on ${restrictedTable} to be denied or empty`,
    );
  }

  // 3. Verify anon cannot invoke service_role-only RPCs
  const { error: rpcUpdateErr } = await anon.rpc(
    "admin_update_profile_atomic",
    {
      p_user_id: "00000000-0000-0000-0000-000000000000",
      p_full_name: null,
      p_role: "OFFICER",
      p_agency_id: null,
      p_is_active: true,
    },
  );
  assert.ok(
    Boolean(rpcUpdateErr),
    "Expected anon call to admin_update_profile_atomic to fail",
  );

  const { error: rpcRevokeErr } = await anon.rpc(
    "admin_revoke_user_sessions",
    { p_user_id: "00000000-0000-0000-0000-000000000000" },
  );
  assert.ok(
    Boolean(rpcRevokeErr),
    "Expected anon call to admin_revoke_user_sessions to fail",
  );

  // 4. Verify ticket-evidence Storage bucket upload, anon denial, and cleanup
  const probePath = `_healthcheck/${Date.now()}-${Math.random().toString(36).slice(2)}.png`;
  const valid1x1Png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  try {
    const { error: uploadErr } = await admin.storage
      .from("ticket-evidence")
      .upload(probePath, valid1x1Png, {
        contentType: "image/png",
        upsert: false,
      });
    assert.equal(uploadErr, null, "Expected service_role storage upload");

    const { error: anonDownloadErr } = await anon.storage
      .from("ticket-evidence")
      .download(probePath);
    assert.ok(
      Boolean(anonDownloadErr),
      "Expected anon storage download to be denied",
    );
  } finally {
    await admin.storage.from("ticket-evidence").remove([probePath]);
  }

  console.log("Live Supabase integration checks passed.");
}

await main();
