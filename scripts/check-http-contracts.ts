import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close(() => reject(new Error("Failed to allocate port")));
        return;
      }
      const { port } = addr;
      server.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

async function waitForHealth(baseUrl: string, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.status === 200) return;
      lastError = new Error(`Unexpected /api/health status: ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(
    `Server did not become healthy within ${timeoutMs}ms: ${String(lastError)}`,
  );
}

async function main() {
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
    await waitForHealth(baseUrl);

    // 1. /api/health & security headers
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.ok(
      (healthRes.headers.get("cache-control") ?? "").includes("no-store"),
      "Expected Cache-Control: no-store on /api/health",
    );
    assert.equal(healthRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(healthRes.headers.get("x-frame-options"), "DENY");
    assert.ok(
      Boolean(healthRes.headers.get("content-security-policy")),
      "Expected Content-Security-Policy header",
    );
    const healthJson = (await healthRes.json()) as {
      status?: string;
      app?: string;
    };
    assert.equal(healthJson.status, "ok");
    assert.equal(healthJson.app, "civitas");

    // 2. Public pages return 200 HTML
    for (const p of [
      "/",
      "/demo",
      "/report",
      "/track",
      "/transparency",
      "/login",
    ]) {
      const res = await fetch(`${baseUrl}${p}`);
      assert.equal(res.status, 200, `Expected 200 on ${p}`);
      assert.ok(
        (res.headers.get("content-type") ?? "").includes("text/html"),
        `Expected text/html on ${p}`,
      );
    }

    // 3. Protected staff pages redirect to /login when unauthenticated
    for (const p of ["/admin", "/officer"]) {
      const res = await fetch(`${baseUrl}${p}`, { redirect: "manual" });
      assert.ok(
        res.status === 307 || res.status === 302,
        `Expected 307/302 redirect on ${p}, got ${res.status}`,
      );
      const location = res.headers.get("location") ?? "";
      assert.ok(
        location.includes("/login"),
        `Expected redirect to /login on ${p}, got "${location}"`,
      );
    }

    // 4. Cross-origin CSRF protection (Origin: https://evil.example)
    const evilOrigin = { Origin: "https://evil.example" };

    const csrfReports = await fetch(`${baseUrl}/api/reports`, {
      method: "POST",
      headers: evilOrigin,
    });
    assert.equal(csrfReports.status, 403);
    assert.ok(
      (csrfReports.headers.get("cache-control") ?? "").includes("no-store"),
      "Expected Cache-Control: no-store on POST /api/reports 403",
    );

    const csrfSupport = await fetch(
      `${baseUrl}/api/reports/CVT-2026-0001/support`,
      {
        method: "POST",
        headers: evilOrigin,
      },
    );
    assert.equal(csrfSupport.status, 403);
    assert.ok(
      (csrfSupport.headers.get("cache-control") ?? "").includes("no-store"),
    );

    const csrfTriagePreview = await fetch(
      `${baseUrl}/api/reports/triage-preview`,
      {
        method: "POST",
        headers: {
          ...evilOrigin,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: "test", description: "test", category: "Jalan & Drainase" }),
      },
    );
    assert.equal(csrfTriagePreview.status, 403);

    const csrfAuditVerify = await fetch(
      `${baseUrl}/api/admin/audit-logs/verify`,
      {
        method: "POST",
        headers: {
          ...evilOrigin,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mode: "all" }),
      },
    );
    assert.equal(csrfAuditVerify.status, 403);
    assert.ok(
      (csrfAuditVerify.headers.get("cache-control") ?? "").includes("no-store"),
    );

    const csrfAdminUser = await fetch(
      `${baseUrl}/api/admin/users/00000000-0000-0000-0000-000000000000`,
      {
        method: "PATCH",
        headers: {
          ...evilOrigin,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ isActive: false }),
      },
    );
    assert.equal(csrfAdminUser.status, 403);
    assert.ok(
      (csrfAdminUser.headers.get("cache-control") ?? "").includes("no-store"),
    );

    // 5. Unauthenticated same-origin staff API calls must be rejected (401 or 503)
    const sameOrigin = { Origin: baseUrl };

    const unauthAuditVerify = await fetch(
      `${baseUrl}/api/admin/audit-logs/verify`,
      {
        method: "POST",
        headers: {
          ...sameOrigin,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mode: "all" }),
      },
    );
    assert.ok(
      unauthAuditVerify.status === 401 || unauthAuditVerify.status === 503,
      `Expected 401/503 on unauth audit verify, got ${unauthAuditVerify.status}`,
    );
    assert.ok(
      (unauthAuditVerify.headers.get("cache-control") ?? "").includes("no-store"),
    );

    const unauthOfficerStatus = await fetch(
      `${baseUrl}/api/officer/tickets/00000000-0000-0000-0000-000000000000/status`,
      {
        method: "POST",
        headers: {
          ...sameOrigin,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "ACCEPTED" }),
      },
    );
    assert.ok(
      unauthOfficerStatus.status === 401 || unauthOfficerStatus.status === 503,
      `Expected 401/503 on unauth officer status, got ${unauthOfficerStatus.status}`,
    );
    assert.ok(
      (unauthOfficerStatus.headers.get("cache-control") ?? "").includes(
        "no-store",
      ),
    );

    // 6. Cron endpoint without Authorization must reject (401 or 503) with no-store
    const unauthCron = await fetch(`${baseUrl}/api/cron/escalate`, {
      method: "POST",
    });
    assert.ok(
      unauthCron.status === 401 || unauthCron.status === 503,
      `Expected 401/503 on unauth cron, got ${unauthCron.status}`,
    );
    assert.ok(
      (unauthCron.headers.get("cache-control") ?? "").includes("no-store"),
    );

    // 7. Public API contracts
    const badTransparencyRange = await fetch(
      `${baseUrl}/api/transparency?range=INVALID`,
    );
    assert.equal(badTransparencyRange.status, 400);

    const transparencyRes = await fetch(`${baseUrl}/api/transparency`);
    assert.ok(
      transparencyRes.status === 200 || transparencyRes.status === 503,
      `Expected 200 or 503 on /api/transparency, got ${transparencyRes.status}`,
    );
    const transparencyJson = (await transparencyRes.json()) as {
      slaMode?: unknown;
      totalCount?: unknown;
      analytics?: unknown;
      error?: unknown;
    };
    if (transparencyRes.status === 200) {
      assert.equal(typeof transparencyJson.slaMode, "string");
      assert.equal(typeof transparencyJson.totalCount, "number");
      assert.ok(
        typeof transparencyJson.analytics === "object" &&
          transparencyJson.analytics !== null,
        "Expected analytics object on /api/transparency 200 response",
      );
    } else {
      assert.equal(typeof transparencyJson.error, "string");
    }

    const badIdempotencyRes = await fetch(`${baseUrl}/api/reports`, {
      method: "POST",
      headers: {
        ...sameOrigin,
        "Idempotency-Key": "bad",
      },
    });
    assert.ok(
      badIdempotencyRes.status === 400 || badIdempotencyRes.status === 503,
      `Expected 400/503 on invalid Idempotency-Key, got ${badIdempotencyRes.status}`,
    );
    assert.ok(
      (badIdempotencyRes.headers.get("cache-control") ?? "").includes(
        "no-store",
      ),
      "Expected Cache-Control: no-store on POST /api/reports",
    );

    const invalidReportCodeRes = await fetch(
      `${baseUrl}/api/reports/INVALID!!`,
    );
    assert.ok(
      invalidReportCodeRes.status === 400 ||
        invalidReportCodeRes.status === 503,
      `Expected 400/503 on GET /api/reports/INVALID!!, got ${invalidReportCodeRes.status}`,
    );
    assert.ok(
      (invalidReportCodeRes.headers.get("cache-control") ?? "").includes(
        "no-store",
      ),
      "Expected Cache-Control: no-store on GET /api/reports/[code] error",
    );

    console.log("HTTP contract checks passed.");
  } catch (err) {
    console.error("HTTP contract test failed. Server logs:\n", serverLogs.join(""));
    throw err;
  } finally {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  }
}

await main();
