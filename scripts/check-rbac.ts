import assert from "node:assert/strict";
import {
  evaluateRouteAccess,
  getDefaultPortalForRole,
  sanitizeRedirectPath,
} from "../src/lib/auth/rbac.ts";

// Default portals
assert.equal(getDefaultPortalForRole("ADMIN"), "/admin");
assert.equal(getDefaultPortalForRole("OFFICER"), "/officer");

// Open-redirect and role-mismatch protection
assert.equal(sanitizeRedirectPath("//evil.com", "ADMIN"), "/admin");
assert.equal(sanitizeRedirectPath("https://evil.com", "OFFICER"), "/officer");
assert.equal(sanitizeRedirectPath("/\\evil", "ADMIN"), "/admin");
assert.equal(sanitizeRedirectPath("/login", "ADMIN"), "/admin");
assert.equal(sanitizeRedirectPath("/admin/users", "OFFICER"), "/officer");
assert.equal(sanitizeRedirectPath("/admin/users", "ADMIN"), "/admin/users");
assert.equal(
  sanitizeRedirectPath("/admin?status=NEW", "ADMIN"),
  "/admin?status=NEW",
);
assert.equal(sanitizeRedirectPath("/admin?status=NEW", "OFFICER"), "/officer");
assert.equal(sanitizeRedirectPath("/login?error=x", "ADMIN"), "/admin");
assert.equal(
  sanitizeRedirectPath("/officer/tickets/123", "OFFICER"),
  "/officer/tickets/123",
);

// Route access: public routes always allowed
assert.deepEqual(evaluateRouteAccess("/", null, false), { allow: true });
assert.deepEqual(evaluateRouteAccess("/report", null, true), { allow: true });

// Route access: unconfigured Supabase blocks protected routes
assert.deepEqual(evaluateRouteAccess("/admin", null, false), {
  allow: false,
  redirectTo: "/login?error=unconfigured",
});
assert.deepEqual(evaluateRouteAccess("/officer/tickets", null, false), {
  allow: false,
  redirectTo: "/login?error=unconfigured",
});

// Route access: unauthenticated staff redirected to login with next
assert.deepEqual(evaluateRouteAccess("/officer", null, true), {
  allow: false,
  redirectTo: "/login?next=%2Fofficer",
});
assert.deepEqual(evaluateRouteAccess("/admin/agencies", null, true), {
  allow: false,
  redirectTo: "/login?next=%2Fadmin%2Fagencies",
});

// Route access: inactive staff blocked
assert.deepEqual(
  evaluateRouteAccess(
    "/officer",
    { role: "OFFICER", isActive: false, agencyId: "ag-1" },
    true,
  ),
  { allow: false, redirectTo: "/login?error=inactive" },
);

// Route access: active officer allowed /officer, blocked from /admin
assert.deepEqual(
  evaluateRouteAccess(
    "/officer",
    { role: "OFFICER", isActive: true, agencyId: "ag-1" },
    true,
  ),
  { allow: true },
);
assert.deepEqual(
  evaluateRouteAccess(
    "/admin",
    { role: "OFFICER", isActive: true, agencyId: "ag-1" },
    true,
  ),
  { allow: false, redirectTo: "/officer" },
);

// Route access: active admin allowed /admin and /officer
assert.deepEqual(
  evaluateRouteAccess(
    "/admin/users",
    { role: "ADMIN", isActive: true, agencyId: null },
    true,
  ),
  { allow: true },
);
assert.deepEqual(
  evaluateRouteAccess(
    "/officer",
    { role: "ADMIN", isActive: true, agencyId: null },
    true,
  ),
  { allow: true },
);

// Authenticated active staff visiting /login redirects to their portal
assert.deepEqual(
  evaluateRouteAccess(
    "/login",
    { role: "ADMIN", isActive: true, agencyId: null },
    true,
  ),
  { allow: false, redirectTo: "/admin" },
);

console.log("RBAC checks passed");
