const KEY = "civitas-my-reports";
const MAX = 10;

/** Tracking codes the citizen submitted from this device (stored locally, never sent anywhere). */
export function getMyReports(): string[] {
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

export function addMyReport(code: string) {
  try {
    const list = getMyReports();
    if (list.includes(code)) return;
    window.localStorage.setItem(KEY, JSON.stringify([code, ...list].slice(0, MAX)));
  } catch {
    // storage unavailable (private mode); feature degrades silently
  }
}
