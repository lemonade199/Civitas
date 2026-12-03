const KEY = "civitas-my-reports";
const MAX = 10;

/** Tracking codes submitted from this browser (stored locally, never sent to server). */
export function getMyReports(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function addMyReport(code: string): void {
  if (typeof window === "undefined") return;
  try {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    const list = getMyReports().filter((c) => c !== clean);
    window.localStorage.setItem(KEY, JSON.stringify([clean, ...list].slice(0, MAX)));
  } catch {
    // storage unavailable (private mode); feature degrades silently
  }
}
