import {
  Agency,
  AuditEvent,
  StaffUser,
  SystemSettings,
  Ticket,
  TriageRule,
} from "../types/civitas";

export const STORAGE_KEY = "civitas_fe_store_v1";
export const STORAGE_SCHEMA_VERSION = 1;

export interface PersistedCivitasState {
  version: number;
  savedAt: string;
  agencies: Agency[];
  users: StaffUser[];
  triageRules: TriageRule[];
  tickets: Ticket[];
  auditEvents: AuditEvent[];
  settings: SystemSettings;
  supportedTicketIds: string[];
  recentTrackCodes: string[];
  submissionTimestamps: number[];
  passwordHashes: Record<string, string>;
}

export function loadPersistedState(): PersistedCivitasState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedCivitasState>;
    if (
      parsed.version !== STORAGE_SCHEMA_VERSION ||
      !Array.isArray(parsed.agencies) ||
      !Array.isArray(parsed.users) ||
      !Array.isArray(parsed.tickets) ||
      !Array.isArray(parsed.auditEvents) ||
      !Array.isArray(parsed.triageRules) ||
      !parsed.settings
    ) {
      return null;
    }
    return {
      version: STORAGE_SCHEMA_VERSION,
      savedAt: parsed.savedAt || new Date().toISOString(),
      agencies: parsed.agencies,
      users: parsed.users,
      triageRules: parsed.triageRules,
      tickets: parsed.tickets,
      auditEvents: parsed.auditEvents,
      settings: parsed.settings,
      supportedTicketIds: Array.isArray(parsed.supportedTicketIds)
        ? parsed.supportedTicketIds
        : [],
      recentTrackCodes: Array.isArray(parsed.recentTrackCodes)
        ? parsed.recentTrackCodes
        : [],
      submissionTimestamps: Array.isArray(parsed.submissionTimestamps)
        ? parsed.submissionTimestamps
        : [],
      passwordHashes:
        parsed.passwordHashes && typeof parsed.passwordHashes === "object"
          ? parsed.passwordHashes
          : {},
    };
  } catch {
    return null;
  }
}

export function savePersistedState(state: PersistedCivitasState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    // Fallback if base64 image attachments exceed browser localStorage quota (~5MB):
    // strip large data URLs (>120KB) while keeping all operational ticket & audit records intact.
    try {
      const stripped: PersistedCivitasState = {
        ...state,
        tickets: state.tickets.map((t) => ({
          ...t,
          attachments: t.attachments.map((att) =>
            att.previewUrl &&
            att.previewUrl.startsWith("data:") &&
            att.previewUrl.length > 120_000
              ? { ...att, previewUrl: undefined }
              : att,
          ),
          resolutionAttachments: t.resolutionAttachments.map((att) =>
            att.previewUrl &&
            att.previewUrl.startsWith("data:") &&
            att.previewUrl.length > 120_000
              ? { ...att, previewUrl: undefined }
              : att,
          ),
        })),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripped));
      return true;
    } catch {
      return false;
    }
  }
}

export function clearPersistedState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
