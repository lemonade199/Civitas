const KEY = "civitas-my-reports";
const MAX = 10;
const TRACKING_CODE_REGEX = /^CIV-\d{4}-[A-HJ-NP-Z2-9]{6}$/;
export const MY_REPORTS_EVENT = "civitas-my-reports-changed";

function notifyChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(MY_REPORTS_EVENT));
  }
}

/** Tracking codes submitted from this browser (stored locally, never sent to server). */
export function getMyReports(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const normalized: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const clean = item.trim().toUpperCase();
      if (!TRACKING_CODE_REGEX.test(clean) || seen.has(clean)) continue;
      seen.add(clean);
      normalized.push(clean);
      if (normalized.length >= MAX) break;
    }
    return normalized;
  } catch {
    return [];
  }
}

export function addMyReport(code: string): void {
  if (typeof window === "undefined") return;
  try {
    const clean = code.trim().toUpperCase();
    if (!TRACKING_CODE_REGEX.test(clean)) return;
    const list = getMyReports().filter((c) => c !== clean);
    window.localStorage.setItem(KEY, JSON.stringify([clean, ...list].slice(0, MAX)));
    notifyChange();
  } catch {
    // storage unavailable (private mode); feature degrades silently
  }
}

export function removeMyReport(code: string): void {
  if (typeof window === "undefined") return;
  try {
    const clean = code.trim().toUpperCase();
    const next = getMyReports().filter((c) => c !== clean);
    window.localStorage.setItem(KEY, JSON.stringify(next));
    notifyChange();
  } catch {
    // ignore storage errors
  }
}

export function clearMyReports(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
    notifyChange();
  } catch {
    // ignore storage errors
  }
}
