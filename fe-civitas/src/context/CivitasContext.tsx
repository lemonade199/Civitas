import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  Agency,
  AuditEvent,
  AuditEventType,
  StaffUser,
  SystemSettings,
  Ticket,
  TicketAttachment,
  TicketPriority,
  TicketStatus,
  ToastMessage,
  TriageRule,
  UserRole,
} from "../types/civitas";
import {
  createInitialSeedDataset,
  INITIAL_AGENCIES,
  INITIAL_TRIAGE_RULES,
  INITIAL_USERS,
} from "../data/seedData";
import {
  canTransitionStatus,
  computeAuditHash,
  getSlaMetrics,
  runSmartTriage,
  STATUS_LABELS,
} from "../lib/sla";
import {
  clearPersistedState,
  loadPersistedState,
  PersistedCivitasState,
  savePersistedState,
  STORAGE_SCHEMA_VERSION,
} from "../services/storageService";
import {
  AuthSession,
  buildDefaultPasswordMap,
  clearActiveSession,
  createSession,
  DEFAULT_INITIAL_STAFF_PASSWORD,
  hashStaffPassword,
  loadActiveSession,
  persistSession,
  verifyStaffCredentials,
} from "../services/authService";
import { ApiClientError, isRemoteApiEnabled } from "../services/apiClient";
import {
  agenciesApi,
  authApi,
  bootstrapApi,
  settingsApi,
  ticketsApi,
  triageRulesApi,
  usersApi,
} from "../services/civitasApi";

export interface SubmitReportInput {
  title: string;
  description: string;
  category: string;
  location: string;
  kelurahan: string;
  rtRw: string;
  reporterName: string;
  reporterContact: string;
  isAnonymous: boolean;
  captchaToken?: string;
  files: Array<{ name: string; sizeKb: number; type: string; previewUrl?: string }>;
}

export type SubmitReportResult =
  | { ok: true; ticket: Ticket }
  | { ok: false; error: string };

export type AuthActionResult =
  | { ok: true; user: StaffUser }
  | { ok: false; error: string };

interface CivitasContextValue {
  role: UserRole;
  currentUser: StaffUser | null;
  authSession: AuthSession | null;
  isAuthenticated: boolean;
  activeOfficerAgencyId: string;
  nowMs: number;
  agencies: Agency[];
  users: StaffUser[];
  triageRules: TriageRule[];
  tickets: Ticket[];
  auditEvents: AuditEvent[];
  settings: SystemSettings;
  supportedTicketIds: string[];
  recentTrackCodes: string[];
  lastSubmittedTicketId: string | null;
  toasts: ToastMessage[];
  apiMode: "remote" | "local";
  isSyncing: boolean;
  refreshFromBackend: () => Promise<void>;

  authenticate: (
    email: string,
    password: string,
    rememberMe?: boolean,
  ) => AuthActionResult;
  authenticateAsync: (
    email: string,
    password: string,
    rememberMe?: boolean,
    captchaToken?: string,
  ) => Promise<AuthActionResult>;
  requestPasswordReset: (email: string) => AuthActionResult;
  updateOwnProfile: (input: { name: string; title: string }) => boolean;
  changeOwnPassword: (
    currentPassword: string,
    newPassword: string,
  ) => { ok: boolean; error?: string };
  logout: () => void;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;

  getAgencyById: (id: string) => Agency | undefined;
  getTicketAuditEvents: (ticketId: string) => AuditEvent[];
  addRecentTrackCode: (code: string) => void;

  submitReport: (input: SubmitReportInput) => SubmitReportResult;
  supportTicket: (ticketId: string) => void;

  acceptTicket: (ticketId: string) => void;
  updateTicketStatus: (
    ticketId: string,
    nextStatus: TicketStatus,
    publicNote?: string,
  ) => boolean;
  completeTicket: (
    ticketId: string,
    resolutionNote: string,
    files: Array<{ name: string; sizeKb: number; type: string; previewUrl?: string }>,
  ) => boolean;
  reopenTicket: (ticketId: string, reason: string) => boolean;
  transferTicket: (
    ticketId: string,
    targetAgencyId: string,
    reason: string,
  ) => boolean;
  addTicketNote: (
    ticketId: string,
    publicNote: string,
    internalNote: string,
  ) => void;
  addTicketEvidence: (
    ticketId: string,
    file: { name: string; sizeKb: number; type: string; previewUrl?: string },
  ) => void;

  addAgency: (input: {
    code: string;
    name: string;
    shortName: string;
    description: string;
  }) => boolean;
  toggleAgencyActive: (agencyId: string) => void;

  addUser: (input: {
    name: string;
    email: string;
    role: "ADMIN" | "OFFICER";
    agencyId?: string;
    title: string;
    initialPassword?: string;
  }) => boolean;
  toggleUserActive: (userId: string) => void;

  addTriageRule: (input: {
    keyword: string;
    category: string;
    agencyId: string;
    priority: TicketPriority;
    urgencyScore: number;
    slaMinutes: number;
  }) => boolean;
  toggleTriageRule: (ruleId: string) => void;
  deleteTriageRule: (ruleId: string) => void;

  updateSettings: (next: SystemSettings) => void;
  exportDataJson: () => string;
  importDataJson: (rawJson: string) => { ok: boolean; error?: string };
  resetAllData: () => void;
}

const CivitasContext = createContext<CivitasContextValue | null>(null);

const DEFAULT_SETTINGS: SystemSettings = {
  slaMethod: "CALENDAR_24_7",
  rateLimitPerMinute: 20,
};

function createFreshStoreState(): PersistedCivitasState {
  const seed = createInitialSeedDataset();
  return {
    version: STORAGE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    agencies: INITIAL_AGENCIES,
    users: INITIAL_USERS,
    triageRules: INITIAL_TRIAGE_RULES,
    tickets: seed.tickets,
    auditEvents: seed.auditEvents,
    settings: DEFAULT_SETTINGS,
    supportedTicketIds: [],
    recentTrackCodes: ["CIV-2026-001", "CIV-2026-002", "CIV-2026-006"],
    submissionTimestamps: [],
    passwordHashes: buildDefaultPasswordMap(INITIAL_USERS),
  };
}

function hydrateInitialStore(): PersistedCivitasState {
  const stored = loadPersistedState();
  if (stored) {
    // Ensure all users have a password hash entry
    const mergedHashes = {
      ...buildDefaultPasswordMap(stored.users),
      ...stored.passwordHashes,
    };
    return {
      ...stored,
      passwordHashes: mergedHashes,
    };
  }
  const fresh = createFreshStoreState();
  savePersistedState(fresh);
  return fresh;
}

export function CivitasProvider({ children }: { children: React.ReactNode }) {
  const [boot] = useState<PersistedCivitasState>(() => hydrateInitialStore());

  const [agencies, setAgencies] = useState<Agency[]>(boot.agencies);
  const [users, setUsers] = useState<StaffUser[]>(boot.users);
  const [triageRules, setTriageRules] = useState<TriageRule[]>(boot.triageRules);
  const [tickets, setTickets] = useState<Ticket[]>(boot.tickets);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(boot.auditEvents);
  const [settings, setSettings] = useState<SystemSettings>(boot.settings);
  const [supportedTicketIds, setSupportedTicketIds] = useState<string[]>(
    boot.supportedTicketIds,
  );
  const [recentTrackCodes, setRecentTrackCodes] = useState<string[]>(
    boot.recentTrackCodes,
  );
  const [submissionTimestamps, setSubmissionTimestamps] = useState<number[]>(
    boot.submissionTimestamps,
  );
  const [passwordHashes, setPasswordHashes] = useState<Record<string, string>>(
    boot.passwordHashes,
  );

  const [authSession, setAuthSession] = useState<AuthSession | null>(() => {
    const existing = loadActiveSession();
    if (!existing) return null;
    const matched = boot.users.find(
      (u) => u.id === existing.userId && u.isActive,
    );
    if (!matched) {
      clearActiveSession();
      return null;
    }
    return existing;
  });

  const [lastSubmittedTicketId, setLastSubmittedTicketId] = useState<
    string | null
  >(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const apiMode: "remote" | "local" = isRemoteApiEnabled() ? "remote" : "local";

  // Live clock tick every 30s so SLA countdowns & auto-escalation stay current
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const refreshFromBackend = async () => {
    if (!isRemoteApiEnabled()) return;
    setIsSyncing(true);
    try {
      const payload = await bootstrapApi.fetchAll(authSession?.token);
      if (Array.isArray(payload.agencies)) setAgencies(payload.agencies);
      if (Array.isArray(payload.triageRules)) setTriageRules(payload.triageRules);
      if (Array.isArray(payload.tickets)) setTickets(payload.tickets);
      if (Array.isArray(payload.auditEvents)) setAuditEvents(payload.auditEvents);
      if (payload.settings) setSettings(payload.settings);
      if (Array.isArray(payload.users)) setUsers(payload.users);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Tidak dapat terhubung ke server API.";
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id: `toast-sync-${Date.now()}`,
          title: "Sinkronisasi backend gagal",
          description: msg,
          variant: "warning",
        },
      ]);
    } finally {
      setIsSyncing(false);
    }
  };

  // Auto-hydrate from remote REST API on mount / auth token change when VITE_API_BASE_URL is set
  useEffect(() => {
    if (!isRemoteApiEnabled()) return;
    void refreshFromBackend();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession?.token]);

  // Derive authenticated user strictly from active session + active staff record
  const currentUser = useMemo<StaffUser | null>(() => {
    if (!authSession) return null;
    const found = users.find((u) => u.id === authSession.userId && u.isActive);
    return found || null;
  }, [authSession, users]);

  // If current user gets deactivated by an admin, terminate session cleanly
  useEffect(() => {
    if (authSession && !currentUser) {
      clearActiveSession();
      setAuthSession(null);
    }
  }, [authSession, currentUser]);

  const role: UserRole = currentUser ? currentUser.role : "PUBLIC";
  const isAuthenticated = Boolean(currentUser && authSession);
  const activeOfficerAgencyId =
    currentUser?.role === "OFFICER" && currentUser.agencyId
      ? currentUser.agencyId
      : agencies[0]?.id || "dishub";

  // Persist store changes to localStorage
  useEffect(() => {
    savePersistedState({
      version: STORAGE_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      agencies,
      users,
      triageRules,
      tickets,
      auditEvents,
      settings,
      supportedTicketIds,
      recentTrackCodes,
      submissionTimestamps,
      passwordHashes,
    });
  }, [
    agencies,
    users,
    triageRules,
    tickets,
    auditEvents,
    settings,
    supportedTicketIds,
    recentTrackCodes,
    submissionTimestamps,
    passwordHashes,
  ]);

  // Real automatic SLA Escalation engine:
  // Any open ticket whose live SLA status is OVERDUE and is not yet marked escalated
  // is automatically escalated and sealed with an ESCALATED SHA-256 audit block.
  useEffect(() => {
    const newlyOverdue = tickets.filter((t) => {
      if (t.isEscalated) return false;
      if (t.status === "COMPLETED" || t.status === "REJECTED") return false;
      const metrics = getSlaMetrics(t, settings.slaMethod, nowMs);
      return metrics.health === "OVERDUE";
    });

    if (newlyOverdue.length === 0) return;

    const nowIso = new Date(nowMs).toISOString();
    const overdueIds = new Set(newlyOverdue.map((t) => t.id));

    setTickets((prev) =>
      prev.map((t) =>
        overdueIds.has(t.id)
          ? {
              ...t,
              isEscalated: true,
              escalationReason:
                t.escalationReason ||
                "Melewati tenggat SLA secara otomatis — dieskalasi ke pengawasan Admin.",
              updatedAt: nowIso,
            }
          : t,
      ),
    );

    setAuditEvents((prev) => {
      const additions: AuditEvent[] = [];
      for (const ticket of newlyOverdue) {
        const existing = prev
          .filter((e) => e.ticketId === ticket.id)
          .sort((a, b) => a.sequence - b.sequence);
        const last = existing[existing.length - 1];
        const sequence = last ? last.sequence + 1 : 1;
        const prevHash = last ? last.currentHash : "GENESIS-CIVITAS-2026";
        const publicSummary =
          "Sistem mendeteksi pelanggaran tenggat SLA. Laporan otomatis dieskalasi ke Admin pengawasan.";
        const payload: Record<string, string | number | boolean | null> = {
          ticketCode: ticket.trackingCode,
          sequence,
          timestamp: nowIso,
          actorLabel: "Sistem Monitoring SLA",
          eventType: "ESCALATED",
          publicSummary,
        };
        const expectedHash = computeAuditHash(payload, prevHash);
        additions.push({
          id: `aud-${ticket.id}-${sequence}-${nowMs}`,
          ticketId: ticket.id,
          ticketCode: ticket.trackingCode,
          sequence,
          timestamp: nowIso,
          actorLabel: "Sistem Monitoring SLA",
          eventType: "ESCALATED",
          publicSummary,
          prevHash,
          currentHash: expectedHash,
          expectedHash,
          payload,
        });
      }
      return [...prev, ...additions];
    });
  }, [tickets, settings.slaMethod, nowMs]);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const pushToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `toast-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      dismissToast(id);
    }, 3800);
  };

  const getAgencyById = (id: string) => agencies.find((a) => a.id === id);

  const getTicketAuditEvents = (ticketId: string) =>
    auditEvents
      .filter((ev) => ev.ticketId === ticketId)
      .sort((a, b) => a.sequence - b.sequence);

  const appendAuditEvent = (
    ticket: Ticket,
    eventType: AuditEventType,
    actorLabel: string,
    publicSummary: string,
    internalNote?: string,
  ) => {
    setAuditEvents((prev) => {
      const existing = prev
        .filter((e) => e.ticketId === ticket.id)
        .sort((a, b) => a.sequence - b.sequence);
      const last = existing[existing.length - 1];
      const sequence = last ? last.sequence + 1 : 1;
      const prevHash = last ? last.currentHash : "GENESIS-CIVITAS-2026";
      const timestamp = new Date().toISOString();
      const payload: Record<string, string | number | boolean | null> = {
        ticketCode: ticket.trackingCode,
        sequence,
        timestamp,
        actorLabel,
        eventType,
        publicSummary,
      };
      const expectedHash = computeAuditHash(payload, prevHash);
      const newEvent: AuditEvent = {
        id: `aud-${ticket.id}-${sequence}-${Date.now()}`,
        ticketId: ticket.id,
        ticketCode: ticket.trackingCode,
        sequence,
        timestamp,
        actorLabel,
        eventType,
        publicSummary,
        internalNote: internalNote?.trim() || undefined,
        prevHash,
        currentHash: expectedHash,
        expectedHash,
        payload,
      };
      return [...prev, newEvent];
    });
  };

  const currentActorLabel = () => {
    if (!currentUser) return "Sistem CIVITAS";
    if (currentUser.role === "ADMIN") {
      return `${currentUser.name} (Admin)`;
    }
    const ag = currentUser.agencyId
      ? getAgencyById(currentUser.agencyId)
      : undefined;
    return `${currentUser.name} (${ag?.code || "Petugas"})`;
  };

  const syncRemote = (task: () => Promise<unknown>, fallbackTitle: string) => {
    if (!isRemoteApiEnabled()) return;
    void task().catch((err) => {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Gagal menyinkronkan perubahan ke server.";
      pushToast({
        title: fallbackTitle,
        description: msg,
        variant: "warning",
      });
    });
  };

  const authenticate = (
    email: string,
    password: string,
    rememberMe = true,
  ): AuthActionResult => {
    const result = verifyStaffCredentials(
      email,
      password,
      users,
      passwordHashes,
    );
    if (!result.ok) {
      return result;
    }
    const session = createSession(result.user, rememberMe);
    setAuthSession(session);
    return { ok: true, user: result.user };
  };

  const authenticateAsync = async (
    email: string,
    password: string,
    rememberMe = true,
    captchaToken?: string,
  ): Promise<AuthActionResult> => {
    if (!isRemoteApiEnabled()) {
      return authenticate(email, password, rememberMe);
    }
    try {
      const res = await authApi.login(
        email.trim().toLowerCase(),
        password,
        captchaToken,
      );
      const issuedAt = new Date().toISOString();
      const ttlMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000;
      const session: AuthSession = {
        userId: res.user.id,
        email: res.user.email,
        role: res.user.role,
        agencyId: res.user.agencyId,
        token: res.token,
        issuedAt,
        expiresAt: res.expiresAt || new Date(Date.now() + ttlMs).toISOString(),
        rememberMe,
      };
      setUsers((prev) =>
        prev.some((u) => u.id === res.user.id)
          ? prev.map((u) => (u.id === res.user.id ? res.user : u))
          : [...prev, res.user],
      );
      persistSession(session);
      setAuthSession(session);
      return { ok: true, user: res.user };
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Gagal menghubungi server autentikasi.";
      return { ok: false, error: message };
    }
  };

  const requestPasswordReset = (email: string): AuthActionResult => {
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      return { ok: false, error: "Masukkan alamat email kedinasan yang valid." };
    }
    const found = users.find((u) => u.email.toLowerCase() === clean);
    if (!found) {
      return {
        ok: false,
        error: "Email tersebut tidak terdaftar pada direktori staf CIVITAS.",
      };
    }
    if (!found.isActive) {
      return {
        ok: false,
        error: "Akun staf dalam status nonaktif. Hubungi Administrator sistem.",
      };
    }
    return { ok: true, user: found };
  };

  const updateOwnProfile = (input: { name: string; title: string }): boolean => {
    if (!currentUser) return false;
    const cleanName = input.name.trim();
    const cleanTitle = input.title.trim();
    if (cleanName.length < 3) {
      pushToast({
        title: "Nama minimal 3 karakter",
        variant: "error",
      });
      return false;
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === currentUser.id
          ? { ...u, name: cleanName, title: cleanTitle || u.title }
          : u,
      ),
    );
    if (authSession?.token) {
      syncRemote(
        () =>
          authApi.updateProfile(authSession.token, {
            name: cleanName,
            title: cleanTitle || currentUser.title,
          }),
        "Gagal menyimpan profil ke server",
      );
    }
    pushToast({
      title: "Profil berhasil diperbarui",
      variant: "success",
    });
    return true;
  };

  const changeOwnPassword = (
    currentPassword: string,
    newPassword: string,
  ): { ok: boolean; error?: string } => {
    if (!currentUser) {
      return { ok: false, error: "Sesi staf tidak aktif." };
    }
    const check = verifyStaffCredentials(
      currentUser.email,
      currentPassword,
      users,
      passwordHashes,
    );
    if (!check.ok && !isRemoteApiEnabled()) {
      return { ok: false, error: "Password saat ini tidak sesuai." };
    }
    if (newPassword.length < 6) {
      return { ok: false, error: "Password baru minimal 6 karakter." };
    }
    if (newPassword === currentPassword) {
      return {
        ok: false,
        error: "Password baru harus berbeda dari password saat ini.",
      };
    }

    const nextHash = hashStaffPassword(currentUser.email, newPassword);
    setPasswordHashes((prev) => ({
      ...prev,
      [currentUser.id]: nextHash,
    }));
    if (authSession?.token) {
      syncRemote(
        () =>
          authApi.changePassword(authSession.token, {
            currentPassword,
            newPassword,
          }),
        "Gagal mengubah password di server",
      );
    }
    pushToast({
      title: "Password berhasil diubah",
      description: "Gunakan password baru untuk login berikutnya.",
      variant: "success",
    });
    return { ok: true };
  };

  const logout = () => {
    const token = authSession?.token;
    if (token) {
      syncRemote(() => authApi.logout(token), "Logout server gagal");
    }
    clearActiveSession();
    setAuthSession(null);
    pushToast({ title: "Berhasil keluar dari sesi staf", variant: "info" });
  };

  const addRecentTrackCode = (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setRecentTrackCodes((prev) =>
      [clean, ...prev.filter((c) => c !== clean)].slice(0, 6),
    );
  };

  const submitReport = (input: SubmitReportInput): SubmitReportResult => {
    // Enforce real sliding-window rate limit from settings.rateLimitPerMinute
    const now = Date.now();
    const recentSubmissions = submissionTimestamps.filter(
      (ts) => now - ts < 60_000,
    );
    if (recentSubmissions.length >= settings.rateLimitPerMinute) {
      const oldest = Math.min(...recentSubmissions);
      const waitSec = Math.max(1, Math.ceil((60_000 - (now - oldest)) / 1000));
      return {
        ok: false,
        error: `Batas pengiriman tercapai (${settings.rateLimitPerMinute} laporan/menit). Silakan coba lagi dalam ${waitSec} detik.`,
      };
    }

    const activeAgencyIds = new Set(
      agencies.filter((a) => a.isActive).map((a) => a.id),
    );
    const activeRules = triageRules.filter(
      (r) => r.isActive && activeAgencyIds.has(r.agencyId),
    );

    const triage = runSmartTriage(
      input.title,
      input.description,
      input.category,
      activeRules,
    );

    // Ensure assigned agency is active; otherwise fall back to first active agency
    const resolvedAgencyId = activeAgencyIds.has(triage.agencyId)
      ? triage.agencyId
      : agencies.find((a) => a.isActive)?.id || triage.agencyId;

    // Generate collision-proof next sequential ticket number
    const maxNum = tickets.reduce((max, t) => {
      const match = t.trackingCode.match(/(\d+)$/);
      const n = match ? Number(match[1]) : 0;
      return Math.max(max, n);
    }, tickets.length);
    const nextNum = maxNum + 1;
    const trackingCode = `CIV-2026-${String(nextNum).padStart(3, "0")}`;
    const id = `tkt-${String(nextNum).padStart(3, "0")}-${now}`;
    const nowIso = new Date(now).toISOString();
    const slaDeadline = new Date(
      now + triage.slaMinutes * 60_000,
    ).toISOString();
    const agencyName =
      getAgencyById(resolvedAgencyId)?.name || resolvedAgencyId;

    const attachments: TicketAttachment[] = input.files.map((f, idx) => ({
      id: `att-${id}-${idx + 1}`,
      name: f.name,
      sizeKb: f.sizeKb,
      type: f.type,
      uploadedAt: nowIso,
      uploadedBy: "CITIZEN",
      previewUrl: f.previewUrl,
    }));

    const newTicket: Ticket = {
      id,
      trackingCode,
      title: input.title.trim(),
      description: input.description.trim(),
      category: triage.category,
      location: input.location.trim(),
      kelurahan: input.kelurahan.trim(),
      rtRw: input.rtRw.trim() || "-",
      agencyId: resolvedAgencyId,
      priority: triage.priority,
      urgencyScore: triage.urgencyScore,
      status: "NEW",
      isAnonymous: input.isAnonymous,
      reporterName: input.isAnonymous
        ? undefined
        : input.reporterName.trim() || undefined,
      reporterContact: input.isAnonymous
        ? undefined
        : input.reporterContact.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
      slaMinutes: triage.slaMinutes,
      slaDeadline,
      isEscalated: false,
      transferCount: 0,
      transferHistory: [],
      supportCount: 1,
      triageReason: triage.reason,
      matchedKeywords: triage.matchedKeywords,
      attachments,
      resolutionAttachments: [],
    };

    setSubmissionTimestamps([...recentSubmissions, now]);
    setTickets((prev) => [newTicket, ...prev]);
    setLastSubmittedTicketId(newTicket.id);
    addRecentTrackCode(trackingCode);
    appendAuditEvent(
      newTicket,
      "CREATED",
      "Sistem Smart Triage",
      `Laporan ${input.isAnonymous ? "anonim " : ""}diterima dan ditetapkan ke ${agencyName} (Skor Urgensi ${triage.urgencyScore}).`,
    );
    pushToast({
      title: "Laporan berhasil dikirim",
      description: `Kode pelacakan: ${trackingCode}`,
      variant: "success",
    });

    syncRemote(
      () =>
        ticketsApi
          .create({
            title: input.title.trim(),
            description: input.description.trim(),
            category: triage.category,
            location: input.location.trim(),
            kelurahan: input.kelurahan.trim(),
            rtRw: input.rtRw.trim() || "-",
            reporterName: input.isAnonymous
              ? undefined
              : input.reporterName.trim() || undefined,
            reporterContact: input.isAnonymous
              ? undefined
              : input.reporterContact.trim() || undefined,
            isAnonymous: input.isAnonymous,
            captchaToken: input.captchaToken,
            files: input.files,
          })
          .then((res) => {
            if (res?.ticket) {
              setTickets((prev) =>
                prev.map((t) => (t.id === newTicket.id ? res.ticket : t)),
              );
            }
          }),
      "Gagal mengirim laporan ke server",
    );

    return { ok: true, ticket: newTicket };
  };

  const supportTicket = (ticketId: string) => {
    if (supportedTicketIds.includes(ticketId)) {
      pushToast({
        title: "Anda sudah mendukung laporan ini",
        variant: "info",
      });
      return;
    }
    setSupportedTicketIds((prev) => [...prev, ticketId]);
    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              supportCount: t.supportCount + 1,
              urgencyScore: Math.min(100, t.urgencyScore + 2),
            }
          : t,
      ),
    );
    pushToast({
      title: "Dukungan tercatat (+1 dukungan, +2 urgensi)",
      variant: "success",
    });
    syncRemote(
      () => ticketsApi.support(ticketId),
      "Gagal menyinkronkan dukungan ke server",
    );
  };

  const acceptTicket = (ticketId: string) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;
    if (target.status !== "NEW") {
      pushToast({
        title: `Laporan ${target.trackingCode} sudah berstatus ${STATUS_LABELS[target.status]}`,
        variant: "info",
      });
      return;
    }
    const nowIso = new Date().toISOString();
    const actor = currentActorLabel();

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: "ACCEPTED",
              firstResponseAt: t.firstResponseAt || nowIso,
              updatedAt: nowIso,
            }
          : t,
      ),
    );
    appendAuditEvent(
      target,
      "ACCEPTED",
      actor,
      `Laporan diverifikasi dan diterima oleh ${actor}.`,
    );
    pushToast({
      title: `Laporan ${target.trackingCode} diterima`,
      variant: "success",
    });
    if (authSession?.token) {
      syncRemote(
        () => ticketsApi.accept(ticketId, authSession.token),
        "Gagal menyinkronkan penerimaan tiket ke server",
      );
    }
  };

  const updateTicketStatus = (
    ticketId: string,
    nextStatus: TicketStatus,
    publicNote?: string,
  ): boolean => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return false;

    if (!canTransitionStatus(target.status, nextStatus)) {
      pushToast({
        title: "Perubahan status tidak diizinkan",
        description: `Status ${STATUS_LABELS[target.status]} tidak dapat langsung diubah ke ${STATUS_LABELS[nextStatus]}.`,
        variant: "warning",
      });
      return false;
    }

    if (nextStatus === "REJECTED" && (!publicNote || publicNote.trim().length < 10)) {
      pushToast({
        title: "Alasan penolakan wajib minimal 10 karakter",
        variant: "error",
      });
      return false;
    }

    const nowIso = new Date().toISOString();
    const actor = currentActorLabel();

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: nextStatus,
              firstResponseAt: t.firstResponseAt || nowIso,
              completedAt:
                nextStatus === "COMPLETED" || nextStatus === "REJECTED"
                  ? nowIso
                  : t.completedAt,
              rejectionReason:
                nextStatus === "REJECTED"
                  ? publicNote?.trim() || "Ditolak berdasarkan verifikasi petugas."
                  : t.rejectionReason,
              updatedAt: nowIso,
            }
          : t,
      ),
    );
    appendAuditEvent(
      target,
      nextStatus === "REJECTED" ? "REJECTED" : "STATUS_CHANGED",
      actor,
      publicNote?.trim()
        ? `Status diubah ke ${STATUS_LABELS[nextStatus]}. ${publicNote.trim()}`
        : `Status penanganan diperbarui menjadi ${STATUS_LABELS[nextStatus]}.`,
    );
    pushToast({
      title: `Status ${target.trackingCode} → ${STATUS_LABELS[nextStatus]}`,
      variant: "success",
    });
    if (authSession?.token) {
      syncRemote(
        () =>
          ticketsApi.updateStatus(
            ticketId,
            { status: nextStatus, publicNote: publicNote?.trim() || undefined },
            authSession.token,
          ),
        "Gagal menyinkronkan status tiket ke server",
      );
    }
    return true;
  };

  const completeTicket = (
    ticketId: string,
    resolutionNote: string,
    files: Array<{ name: string; sizeKb: number; type: string; previewUrl?: string }>,
  ): boolean => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return false;
    if (target.status === "COMPLETED" || target.status === "REJECTED") {
      pushToast({
        title: "Laporan sudah ditutup",
        variant: "warning",
      });
      return false;
    }

    const nowIso = new Date().toISOString();
    const actor = currentActorLabel();

    const newResFiles: TicketAttachment[] = files.map((f, idx) => ({
      id: `res-${ticketId}-${Date.now()}-${idx}`,
      name: f.name,
      sizeKb: f.sizeKb,
      type: f.type,
      uploadedAt: nowIso,
      uploadedBy: "OFFICER",
      previewUrl: f.previewUrl,
    }));

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: "COMPLETED",
              firstResponseAt: t.firstResponseAt || nowIso,
              completedAt: nowIso,
              updatedAt: nowIso,
              resolutionNote: resolutionNote.trim(),
              resolutionAttachments: [...t.resolutionAttachments, ...newResFiles],
            }
          : t,
      ),
    );
    appendAuditEvent(
      target,
      "COMPLETED",
      actor,
      `Laporan diselesaikan: ${resolutionNote.trim()}`,
    );
    pushToast({
      title: `Laporan ${target.trackingCode} diselesaikan`,
      description: "Bukti dan catatan penyelesaian telah dipublikasikan.",
      variant: "success",
    });
    if (authSession?.token) {
      syncRemote(
        () =>
          ticketsApi.complete(
            ticketId,
            { resolutionNote: resolutionNote.trim(), files },
            authSession.token,
          ),
        "Gagal menyinkronkan penyelesaian tiket ke server",
      );
    }
    return true;
  };

  const reopenTicket = (ticketId: string, reason: string): boolean => {
    if (role !== "ADMIN") {
      pushToast({
        title: "Hanya Administrator yang dapat membuka kembali tiket tertutup",
        variant: "error",
      });
      return false;
    }
    const target = tickets.find((t) => t.id === ticketId);
    if (!target || (target.status !== "COMPLETED" && target.status !== "REJECTED")) {
      return false;
    }
    const cleanReason = reason.trim();
    if (cleanReason.length < 10) {
      pushToast({
        title: "Alasan pembukaan kembali minimal 10 karakter",
        variant: "error",
      });
      return false;
    }

    const nowIso = new Date().toISOString();
    const actor = currentActorLabel();

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: "IN_PROGRESS",
              completedAt: undefined,
              updatedAt: nowIso,
            }
          : t,
      ),
    );
    appendAuditEvent(
      target,
      "STATUS_CHANGED",
      actor,
      `Tiket dibuka kembali oleh Admin ke status Diproses. Alasan: ${cleanReason}`,
    );
    pushToast({
      title: `${target.trackingCode} dibuka kembali`,
      variant: "warning",
    });
    if (authSession?.token) {
      syncRemote(
        () => ticketsApi.reopen(ticketId, cleanReason, authSession.token),
        "Gagal menyinkronkan reopen tiket ke server",
      );
    }
    return true;
  };

  const transferTicket = (
    ticketId: string,
    targetAgencyId: string,
    reason: string,
  ): boolean => {
    const target = tickets.find((t) => t.id === ticketId);
    const destAgency = getAgencyById(targetAgencyId);
    if (
      !target ||
      !destAgency ||
      !destAgency.isActive ||
      target.agencyId === targetAgencyId
    ) {
      pushToast({
        title: "Pengalihan gagal",
        description: "Pilih instansi tujuan aktif yang berbeda.",
        variant: "error",
      });
      return false;
    }
    if (target.status === "COMPLETED" || target.status === "REJECTED") {
      pushToast({
        title: "Tiket yang sudah ditutup tidak dapat dialihkan",
        variant: "warning",
      });
      return false;
    }

    const nowIso = new Date().toISOString();
    const actor = currentActorLabel();

    // CRITICAL BUSINESS RULE: Never reset slaDeadline or createdAt on transfer
    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              agencyId: targetAgencyId,
              status: "NEW",
              updatedAt: nowIso,
              transferCount: t.transferCount + 1,
              transferHistory: [
                ...t.transferHistory,
                {
                  id: `trf-${ticketId}-${Date.now()}`,
                  fromAgencyId: t.agencyId,
                  toAgencyId: targetAgencyId,
                  reason: reason.trim(),
                  actorLabel: actor,
                  timestamp: nowIso,
                },
              ],
            }
          : t,
      ),
    );

    appendAuditEvent(
      target,
      "TRANSFERRED",
      actor,
      `Dialihkan ke ${destAgency.name}. Alasan: ${reason.trim()}. Tenggat SLA awal tidak di-reset.`,
    );
    pushToast({
      title: `${target.trackingCode} dialihkan ke ${destAgency.shortName}`,
      description: "Transfer count bertambah dan SLA tetap berjalan.",
      variant: "warning",
    });
    if (authSession?.token) {
      syncRemote(
        () =>
          ticketsApi.transfer(
            ticketId,
            { targetAgencyId, reason: reason.trim() },
            authSession.token,
          ),
        "Gagal menyinkronkan pengalihan tiket ke server",
      );
    }
    return true;
  };

  const addTicketNote = (
    ticketId: string,
    publicNote: string,
    internalNote: string,
  ) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const actor = currentActorLabel();

    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, updatedAt: nowIso } : t)),
    );
    appendAuditEvent(
      target,
      "NOTE_ADDED",
      actor,
      publicNote.trim() || "Catatan koordinasi internal petugas ditambahkan.",
      internalNote.trim() || undefined,
    );
    pushToast({
      title: "Catatan penanganan disimpan",
      variant: "success",
    });
    if (authSession?.token) {
      syncRemote(
        () =>
          ticketsApi.addNote(
            ticketId,
            { publicNote: publicNote.trim(), internalNote: internalNote.trim() },
            authSession.token,
          ),
        "Gagal menyinkronkan catatan ke server",
      );
    }
  };

  const addTicketEvidence = (
    ticketId: string,
    file: { name: string; sizeKb: number; type: string; previewUrl?: string },
  ) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const actor = currentActorLabel();

    const attachment: TicketAttachment = {
      id: `evf-${ticketId}-${Date.now()}`,
      name: file.name,
      sizeKb: file.sizeKb,
      type: file.type,
      uploadedAt: nowIso,
      uploadedBy: "OFFICER",
      previewUrl: file.previewUrl,
    };

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              updatedAt: nowIso,
              attachments: [...t.attachments, attachment],
            }
          : t,
      ),
    );
    appendAuditEvent(
      target,
      "EVIDENCE_UPLOADED",
      actor,
      `Petugas mengunggah berkas bukti lapangan: ${file.name}.`,
    );
    pushToast({
      title: "Bukti lapangan ditambahkan",
      description: file.name,
      variant: "success",
    });
    if (authSession?.token) {
      syncRemote(
        () => ticketsApi.addEvidence(ticketId, file, authSession.token),
        "Gagal menyinkronkan bukti lapangan ke server",
      );
    }
  };

  const addAgency = (input: {
    code: string;
    name: string;
    shortName: string;
    description: string;
  }): boolean => {
    const upperCode = input.code.toUpperCase().trim();
    if (agencies.some((a) => a.code.toUpperCase() === upperCode)) {
      pushToast({
        title: `Kode instansi "${upperCode}" sudah digunakan`,
        variant: "error",
      });
      return false;
    }
    const id =
      upperCode.toLowerCase().replace(/[^a-z0-9]/g, "") || `ag-${Date.now()}`;
    setAgencies((prev) => [
      ...prev,
      {
        id,
        code: upperCode,
        name: input.name.trim(),
        shortName: input.shortName.trim() || input.name.trim(),
        description: input.description.trim(),
        isActive: true,
      },
    ]);
    pushToast({
      title: `Instansi ${input.name} ditambahkan`,
      variant: "success",
    });
    if (authSession?.token) {
      syncRemote(
        () =>
          agenciesApi.create(
            {
              code: upperCode,
              name: input.name.trim(),
              shortName: input.shortName.trim() || input.name.trim(),
              description: input.description.trim(),
            },
            authSession.token,
          ),
        "Gagal menambahkan instansi di server",
      );
    }
    return true;
  };

  const toggleAgencyActive = (agencyId: string) => {
    setAgencies((prev) =>
      prev.map((a) => (a.id === agencyId ? { ...a, isActive: !a.isActive } : a)),
    );
    pushToast({ title: "Status instansi diperbarui", variant: "info" });
    if (authSession?.token) {
      syncRemote(
        () => agenciesApi.toggleActive(agencyId, authSession.token),
        "Gagal memperbarui status instansi di server",
      );
    }
  };

  const addUser = (input: {
    name: string;
    email: string;
    role: "ADMIN" | "OFFICER";
    agencyId?: string;
    title: string;
    initialPassword?: string;
  }): boolean => {
    const cleanEmail = input.email.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      pushToast({
        title: "Email sudah terdaftar",
        description: `Akun dengan email ${cleanEmail} sudah ada.`,
        variant: "error",
      });
      return false;
    }

    const id = `usr-${Date.now()}`;
    const pwd =
      input.initialPassword && input.initialPassword.length >= 6
        ? input.initialPassword
        : DEFAULT_INITIAL_STAFF_PASSWORD;

    setUsers((prev) => [
      ...prev,
      {
        id,
        name: input.name.trim(),
        email: cleanEmail,
        role: input.role,
        agencyId: input.role === "OFFICER" ? input.agencyId : undefined,
        title:
          input.title.trim() ||
          (input.role === "ADMIN" ? "Admin Sistem" : "Petugas Instansi"),
        isActive: true,
      },
    ]);
    setPasswordHashes((prev) => ({
      ...prev,
      [id]: hashStaffPassword(cleanEmail, pwd),
    }));
    pushToast({
      title: `Akun ${input.name} berhasil ditambahkan`,
      description: `Dapat langsung login menggunakan ${cleanEmail}.`,
      variant: "success",
    });
    if (authSession?.token) {
      syncRemote(
        () => usersApi.create({ ...input, email: cleanEmail }, authSession.token),
        "Gagal menambahkan akun staf di server",
      );
    }
    return true;
  };

  const toggleUserActive = (userId: string) => {
    if (currentUser && currentUser.id === userId) {
      pushToast({
        title: "Tidak dapat menonaktifkan akun sendiri",
        variant: "warning",
      });
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, isActive: !u.isActive } : u)),
    );
    pushToast({ title: "Status akun pengguna diperbarui", variant: "info" });
    if (authSession?.token) {
      syncRemote(
        () => usersApi.toggleActive(userId, authSession.token),
        "Gagal memperbarui status akun di server",
      );
    }
  };

  const addTriageRule = (input: {
    keyword: string;
    category: string;
    agencyId: string;
    priority: TicketPriority;
    urgencyScore: number;
    slaMinutes: number;
  }): boolean => {
    const cleanKeyword = input.keyword.trim().toLowerCase();
    if (triageRules.some((r) => r.keyword.toLowerCase() === cleanKeyword)) {
      pushToast({
        title: `Keyword "${cleanKeyword}" sudah terdaftar`,
        variant: "error",
      });
      return false;
    }
    setTriageRules((prev) => [
      {
        id: `rule-${Date.now()}`,
        keyword: cleanKeyword,
        category: input.category,
        agencyId: input.agencyId,
        priority: input.priority,
        urgencyScore: input.urgencyScore,
        slaMinutes: input.slaMinutes,
        isActive: true,
      },
      ...prev,
    ]);
    pushToast({
      title: `Aturan keyword "${cleanKeyword}" ditambahkan`,
      variant: "success",
    });
    if (authSession?.token) {
      syncRemote(
        () =>
          triageRulesApi.create(
            { ...input, keyword: cleanKeyword },
            authSession.token,
          ),
        "Gagal menambahkan aturan triage di server",
      );
    }
    return true;
  };

  const toggleTriageRule = (ruleId: string) => {
    setTriageRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, isActive: !r.isActive } : r)),
    );
    pushToast({ title: "Status aturan triage diperbarui", variant: "info" });
    if (authSession?.token) {
      syncRemote(
        () => triageRulesApi.toggleActive(ruleId, authSession.token),
        "Gagal memperbarui aturan triage di server",
      );
    }
  };

  const deleteTriageRule = (ruleId: string) => {
    setTriageRules((prev) => prev.filter((r) => r.id !== ruleId));
    pushToast({ title: "Aturan triage dihapus", variant: "info" });
    if (authSession?.token) {
      syncRemote(
        () => triageRulesApi.remove(ruleId, authSession.token),
        "Gagal menghapus aturan triage di server",
      );
    }
  };

  const updateSettings = (next: SystemSettings) => {
    setSettings(next);
    pushToast({
      title: "Pengaturan sistem berhasil disimpan",
      description: `SLA: ${next.slaMethod === "CALENDAR_24_7" ? "Calendar 24/7" : "Jam Kerja (Sen–Jum 08:00–17:00)"} · Rate limit: ${next.rateLimitPerMinute}/menit`,
      variant: "success",
    });
    if (authSession?.token) {
      syncRemote(
        () => settingsApi.update(next, authSession.token),
        "Gagal menyimpan pengaturan di server",
      );
    }
  };

  const exportDataJson = (): string => {
    const payload: PersistedCivitasState = {
      version: STORAGE_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      agencies,
      users,
      triageRules,
      tickets,
      auditEvents,
      settings,
      supportedTicketIds,
      recentTrackCodes,
      submissionTimestamps,
      passwordHashes,
    };
    return JSON.stringify(payload, null, 2);
  };

  const importDataJson = (rawJson: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<PersistedCivitasState>;
      if (
        !Array.isArray(parsed.agencies) ||
        !Array.isArray(parsed.users) ||
        !Array.isArray(parsed.tickets) ||
        !Array.isArray(parsed.auditEvents) ||
        !Array.isArray(parsed.triageRules) ||
        !parsed.settings
      ) {
        return { ok: false, error: "Struktur berkas cadangan JSON tidak valid." };
      }
      setAgencies(parsed.agencies);
      setUsers(parsed.users);
      setTriageRules(parsed.triageRules);
      setTickets(parsed.tickets);
      setAuditEvents(parsed.auditEvents);
      setSettings(parsed.settings);
      setSupportedTicketIds(
        Array.isArray(parsed.supportedTicketIds)
          ? parsed.supportedTicketIds
          : [],
      );
      setRecentTrackCodes(
        Array.isArray(parsed.recentTrackCodes) ? parsed.recentTrackCodes : [],
      );
      setPasswordHashes({
        ...buildDefaultPasswordMap(parsed.users),
        ...(parsed.passwordHashes || {}),
      });
      pushToast({
        title: "Cadangan data berhasil dipulihkan",
        description: `${parsed.tickets.length} laporan dan ${parsed.auditEvents.length} blok audit dimuat.`,
        variant: "success",
      });
      return { ok: true };
    } catch {
      return { ok: false, error: "File bukan JSON yang valid." };
    }
  };

  const resetAllData = () => {
    clearPersistedState();
    const fresh = createFreshStoreState();
    setAgencies(fresh.agencies);
    setUsers(fresh.users);
    setTriageRules(fresh.triageRules);
    setTickets(fresh.tickets);
    setAuditEvents(fresh.auditEvents);
    setSettings(fresh.settings);
    setSupportedTicketIds(fresh.supportedTicketIds);
    setRecentTrackCodes(fresh.recentTrackCodes);
    setSubmissionTimestamps([]);
    setPasswordHashes(fresh.passwordHashes);
    setLastSubmittedTicketId(null);
    savePersistedState(fresh);
    pushToast({
      title: "Data penyimpanan lokal telah dikembalikan",
      description: "Seluruh data dan konfigurasi kembali ke kondisi awal.",
      variant: "success",
    });
  };

  return (
    <CivitasContext.Provider
      value={{
        role,
        currentUser,
        authSession,
        isAuthenticated,
        activeOfficerAgencyId,
        nowMs,
        agencies,
        users,
        triageRules,
        tickets,
        auditEvents,
        settings,
        supportedTicketIds,
        recentTrackCodes,
        lastSubmittedTicketId,
        toasts,
        apiMode,
        isSyncing,
        refreshFromBackend,
        authenticate,
        authenticateAsync,
        requestPasswordReset,
        updateOwnProfile,
        changeOwnPassword,
        logout,
        pushToast,
        dismissToast,
        getAgencyById,
        getTicketAuditEvents,
        addRecentTrackCode,
        submitReport,
        supportTicket,
        acceptTicket,
        updateTicketStatus,
        completeTicket,
        reopenTicket,
        transferTicket,
        addTicketNote,
        addTicketEvidence,
        addAgency,
        toggleAgencyActive,
        addUser,
        toggleUserActive,
        addTriageRule,
        toggleTriageRule,
        deleteTriageRule,
        updateSettings,
        exportDataJson,
        importDataJson,
        resetAllData,
      }}
    >
      {children}
    </CivitasContext.Provider>
  );
}

export function useCivitas() {
  const ctx = useContext(CivitasContext);
  if (!ctx) {
    throw new Error("useCivitas must be used inside CivitasProvider");
  }
  return ctx;
}
