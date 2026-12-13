import { sha256Sync } from "../lib/sha256";
import { StaffUser } from "../types/civitas";

const SESSION_STORAGE_KEY = "civitas_auth_session_v1";
const PASSWORD_SALT = "CIVITAS-2026-AUTH-SALT-V1";
export const DEFAULT_INITIAL_STAFF_PASSWORD = "civitas123";

export interface AuthSession {
  userId: string;
  email: string;
  role: "ADMIN" | "OFFICER";
  agencyId?: string;
  token: string;
  issuedAt: string;
  expiresAt: string;
  rememberMe: boolean;
}

export function hashStaffPassword(email: string, plainPassword: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  return sha256Sync(`${PASSWORD_SALT}:${normalizedEmail}:${plainPassword}`);
}

export function buildDefaultPasswordMap(
  users: StaffUser[],
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const user of users) {
    map[user.id] = hashStaffPassword(user.email, DEFAULT_INITIAL_STAFF_PASSWORD);
  }
  return map;
}

export function verifyStaffCredentials(
  email: string,
  plainPassword: string,
  users: StaffUser[],
  passwordHashes: Record<string, string>,
): { ok: true; user: StaffUser } | { ok: false; error: string } {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { ok: false, error: "Format email kedinasan tidak valid." };
  }
  if (plainPassword.length < 6) {
    return { ok: false, error: "Password minimal 6 karakter." };
  }

  const user = users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    return {
      ok: false,
      error: "Email atau password tidak sesuai dengan akun staf terdaftar.",
    };
  }

  if (!user.isActive) {
    return {
      ok: false,
      error:
        "Akun staf ini sedang dinonaktifkan. Hubungi Administrator sistem.",
    };
  }

  const storedHash =
    passwordHashes[user.id] ||
    hashStaffPassword(user.email, DEFAULT_INITIAL_STAFF_PASSWORD);
  const candidateHash = hashStaffPassword(user.email, plainPassword);

  if (candidateHash !== storedHash) {
    return {
      ok: false,
      error: "Email atau password tidak sesuai dengan akun staf terdaftar.",
    };
  }

  return { ok: true, user };
}

export function createSession(user: StaffUser, rememberMe: boolean): AuthSession {
  const issuedAt = new Date().toISOString();
  const ttlMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  const token = sha256Sync(
    `${user.id}:${user.email}:${issuedAt}:${Math.random().toString(36)}`,
  );

  const session: AuthSession = {
    userId: user.id,
    email: user.email,
    role: user.role,
    agencyId: user.agencyId,
    token,
    issuedAt,
    expiresAt,
    rememberMe,
  };

  persistSession(session);
  return session;
}

export function persistSession(session: AuthSession): void {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    const target = session.rememberMe
      ? window.localStorage
      : window.sessionStorage;
    target.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function loadActiveSession(): AuthSession | null {
  try {
    const raw =
      window.sessionStorage.getItem(SESSION_STORAGE_KEY) ||
      window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed.userId || !parsed.role || !parsed.expiresAt) return null;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      clearActiveSession();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveSession(): void {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // ignore
  }
}
