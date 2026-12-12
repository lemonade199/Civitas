import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createServerClient } from "@supabase/ssr";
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

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close(() => reject(new Error("Failed to acquire port")));
        return;
      }
      const port = addr.port;
      server.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl: string, timeoutMs = 20_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.status === 200) return;
    } catch {
      // Server still starting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${baseUrl}/api/health`);
}

async function signInAsCookieHeader(
  supabaseUrl: string,
  anonKey: string,
  email: string,
  password: string,
): Promise<string> {
  const jar = new Map<string, string>();
  const ssrClient = createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return Array.from(jar.entries()).map(([name, value]) => ({
          name,
          value,
        }));
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          if (value === "") {
            jar.delete(name);
          } else {
            jar.set(name, value);
          }
        }
      },
    },
  });

  const { error } = await ssrClient.auth.signInWithPassword({
    email,
    password,
  });
  assert.equal(error, null, `Failed to sign in ephemeral user ${email}`);
  const header = Array.from(jar.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
  assert.ok(header.length > 0, `Expected SSR auth cookies for ${email}`);
  return header;
}

async function main() {
  loadEnvLocalIfPresent();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const cronSecret = process.env.CRON_SECRET?.trim() ?? "";
  const allowSkip = process.argv.includes("--allow-skip");
  const withMutation = process.argv.includes("--with-mutation");

  if (!supabaseUrl || !anonKey || !serviceKey) {
    const msg =
      "Authenticated E2E checks skipped/blocked: set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY.";
    if (allowSkip) {
      console.log(msg);
      return;
    }
    console.error(msg);
    process.exit(1);
  }

  const adminDb = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: agencies, error: agErr } = await adminDb
    .from("agencies")
    .select("id, name, code")
    .eq("is_active", true)
    .order("created_at", { ascending: true });
  assert.equal(agErr, null, "Failed to query active agencies");
  assert.ok(
    agencies && agencies.length > 0,
    "Expected at least 1 active agency for authenticated E2E",
  );
  const agencyA = agencies[0];

  const runSuffix = randomUUID().slice(0, 8);
  const adminEmail = `e2e-admin-${runSuffix}@civitas.local`;
  const officerEmail = `e2e-officer-${runSuffix}@civitas.local`;
  const password = `Civitas!${randomUUID()}`;

  let tempAdminId: string | null = null;
  let tempOfficerId: string | null = null;

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const nextBin = path.join(
    process.cwd(),
    "node_modules",
    "next",
    "dist",
    "bin",
    "next",
  );
  const serverLogs: string[] = [];
  const child = spawn(
    process.execPath,
    [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NEXT_PUBLIC_APP_URL: baseUrl,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  child.stdout?.on("data", (chunk) => serverLogs.push(String(chunk)));
  child.stderr?.on("data", (chunk) => serverLogs.push(String(chunk)));

  try {
    const adminCreate = await adminDb.auth.admin.createUser({
      email: adminEmail,
      password,
      email_confirm: true,
    });
    assert.equal(adminCreate.error, null, "Failed to create ephemeral admin");
    tempAdminId = adminCreate.data.user.id;

    const officerCreate = await adminDb.auth.admin.createUser({
      email: officerEmail,
      password,
      email_confirm: true,
    });
    assert.equal(officerCreate.error, null, "Failed to create ephemeral officer");
    tempOfficerId = officerCreate.data.user.id;

    const { error: profErr } = await adminDb.from("profiles").insert([
      {
        id: tempAdminId,
        full_name: "E2E Temp Admin",
        role: "ADMIN",
        agency_id: null,
        is_active: true,
      },
      {
        id: tempOfficerId,
        full_name: "E2E Temp Officer",
        role: "OFFICER",
        agency_id: agencyA.id,
        is_active: true,
      },
    ]);
    assert.equal(profErr, null, "Failed to insert ephemeral profiles");

    const [adminCookie, officerCookie] = await Promise.all([
      signInAsCookieHeader(supabaseUrl, anonKey, adminEmail, password),
      signInAsCookieHeader(supabaseUrl, anonKey, officerEmail, password),
    ]);

    await waitForHealth(baseUrl);
    const sameOrigin = {
      Origin: baseUrl,
      Referer: `${baseUrl}/`,
    };

    // 1. Admin portal & API access
    const adminPageRes = await fetch(`${baseUrl}/admin`, {
      headers: { Cookie: adminCookie },
      redirect: "manual",
    });
    assert.equal(
      adminPageRes.status,
      200,
      `Expected 200 on GET /admin for ADMIN, got ${adminPageRes.status}`,
    );

    const adminAuditVerifyRes = await fetch(
      `${baseUrl}/api/admin/audit-logs/verify`,
      {
        method: "POST",
        headers: {
          ...sameOrigin,
          Cookie: adminCookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mode: "all" }),
      },
    );
    assert.equal(
      adminAuditVerifyRes.status,
      200,
      `Expected 200 on POST /api/admin/audit-logs/verify for ADMIN, got ${adminAuditVerifyRes.status}`,
    );
    const auditJson = (await adminAuditVerifyRes.json()) as {
      mode?: unknown;
      summary?: unknown;
    };
    assert.equal(auditJson.mode, "all");
    assert.ok(
      typeof auditJson.summary === "object" && auditJson.summary !== null,
      "Expected summary object on POST /api/admin/audit-logs/verify",
    );

    // 2. Officer portal & RBAC enforcement
    const officerPageRes = await fetch(`${baseUrl}/officer`, {
      headers: { Cookie: officerCookie },
      redirect: "manual",
    });
    assert.equal(
      officerPageRes.status,
      200,
      `Expected 200 on GET /officer for OFFICER, got ${officerPageRes.status}`,
    );

    const officerAdminPageRes = await fetch(`${baseUrl}/admin`, {
      headers: { Cookie: officerCookie },
      redirect: "manual",
    });
    assert.ok(
      officerAdminPageRes.status === 307 || officerAdminPageRes.status === 302,
      `Expected redirect on GET /admin for OFFICER, got ${officerAdminPageRes.status}`,
    );

    const officerAdminApiRes = await fetch(
      `${baseUrl}/api/admin/audit-logs/verify`,
      {
        method: "POST",
        headers: {
          ...sameOrigin,
          Cookie: officerCookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mode: "all" }),
      },
    );
    assert.equal(
      officerAdminApiRes.status,
      403,
      `Expected 403 on POST /api/admin/audit-logs/verify for OFFICER, got ${officerAdminApiRes.status}`,
    );

    // 3. Cross-agency IDOR check on existing ticket from another agency
    const { data: otherTicket } = await adminDb
      .from("tickets")
      .select("id")
      .neq("agency_id", agencyA.id)
      .limit(1)
      .maybeSingle();

    if (otherTicket?.id) {
      const idorRes = await fetch(
        `${baseUrl}/api/officer/tickets/${otherTicket.id}/notes`,
        {
          method: "POST",
          headers: {
            ...sameOrigin,
            Cookie: officerCookie,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ publicNote: "IDOR probe" }),
        },
      );
      assert.equal(
        idorRes.status,
        403,
        `Expected 403 cross-agency IDOR on /api/officer/tickets/${otherTicket.id}/notes, got ${idorRes.status}`,
      );
    }

    // 4. Cron escalation endpoint auth check
    if (cronSecret) {
      const cronRes = await fetch(`${baseUrl}/api/cron/escalate`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cronSecret}`,
        },
      });
      assert.equal(
        cronRes.status,
        200,
        `Expected 200 on POST /api/cron/escalate with valid CRON_SECRET, got ${cronRes.status}`,
      );
      const cronJson = (await cronRes.json()) as { ok?: unknown };
      assert.equal(cronJson.ok, true);
    }

    // 5. Optional full Citizen -> Officer -> Closed E2E flow (--with-mutation)
    if (withMutation) {
      const idempKey = randomUUID();
      const form = new FormData();
      form.append("title", `E2E Uji Jalan Rusak ${runSuffix}`);
      form.append(
        "description",
        "Laporan uji E2E terautentikasi untuk memastikan alur lengkap berjalan.",
      );
      form.append("category", "Infrastruktur & Jalan");
      form.append("district", "Kecamatan Uji");
      form.append("village", "Kelurahan Uji");
      form.append("addressDetail", "Jl. Pengujian No. 1");
      form.append("isAnonymous", "true");

      const createRes = await fetch(`${baseUrl}/api/reports`, {
        method: "POST",
        headers: {
          ...sameOrigin,
          "Idempotency-Key": idempKey,
        },
        body: form,
      });
      assert.equal(createRes.status, 201, `Expected 201 on POST /api/reports`);
      const created = (await createRes.json()) as { trackingCode: string };
      assert.ok(created.trackingCode.startsWith("CIV-"));

      const replayRes = await fetch(`${baseUrl}/api/reports`, {
        method: "POST",
        headers: {
          ...sameOrigin,
          "Idempotency-Key": idempKey,
        },
        body: form,
      });
      assert.equal(replayRes.status, 200);
      assert.equal(replayRes.headers.get("idempotent-replayed"), "true");

      const verifyAuditRes = await fetch(
        `${baseUrl}/api/reports/${created.trackingCode}/verify-audit`,
      );
      assert.equal(verifyAuditRes.status, 200);
      const verifyAuditJson = (await verifyAuditRes.json()) as {
        valid?: unknown;
      };
      assert.equal(verifyAuditJson.valid, true);
    }

    console.log("Authenticated E2E checks passed.");
  } catch (err) {
    console.error("Authenticated E2E test failed. Server logs:\n", serverLogs.join(""));
    throw err;
  } finally {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
    if (tempOfficerId) {
      await adminDb.from("profiles").delete().eq("id", tempOfficerId);
      await adminDb.auth.admin.deleteUser(tempOfficerId);
    }
    if (tempAdminId) {
      await adminDb.from("profiles").delete().eq("id", tempAdminId);
      await adminDb.auth.admin.deleteUser(tempAdminId);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
