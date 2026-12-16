import { apiRequest, isRemoteApiEnabled } from "./apiClient";
import {
  Agency,
  AuditEvent,
  StaffUser,
  SystemSettings,
  Ticket,
  TicketPriority,
  TicketStatus,
  TriageRule,
} from "../types/civitas";

export interface RemoteLoginResponse {
  token: string;
  expiresAt?: string;
  user: StaffUser;
}

export interface BootstrapPayload {
  agencies: Agency[];
  triageRules: TriageRule[];
  tickets: Ticket[];
  auditEvents: AuditEvent[];
  settings: SystemSettings;
  users?: StaffUser[];
}

export interface CreateTicketRequest {
  title: string;
  description: string;
  category: string;
  location: string;
  kelurahan: string;
  rtRw: string;
  reporterName?: string;
  reporterContact?: string;
  isAnonymous: boolean;
  captchaToken?: string;
  files: Array<{
    name: string;
    sizeKb: number;
    type: string;
    previewUrl?: string;
  }>;
}

export const authApi = {
  getCaptchaConfig() {
    return apiRequest<{ enabled: boolean; siteKey: string }>(
      "/auth/captcha-config",
      { method: "GET" },
    );
  },
  login(email: string, password: string, captchaToken?: string) {
    return apiRequest<RemoteLoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, captchaToken }),
    });
  },
  me(token: string) {
    return apiRequest<{ user: StaffUser }>("/auth/me", {
      method: "GET",
      token,
    });
  },
  logout(token: string) {
    return apiRequest<void>("/auth/logout", {
      method: "POST",
      token,
    });
  },
  requestPasswordReset(email: string) {
    return apiRequest<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },
  updateProfile(token: string, payload: { name: string; title: string }) {
    return apiRequest<{ user: StaffUser }>("/auth/profile", {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
  changePassword(
    token: string,
    payload: { currentPassword: string; newPassword: string },
  ) {
    return apiRequest<{ ok: boolean }>("/auth/change-password", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },
};

export const ticketsApi = {
  list(token?: string | null) {
    return apiRequest<Ticket[]>("/tickets", {
      method: "GET",
      token,
    });
  },
  getByTrackingCode(trackingCode: string) {
    return apiRequest<{ ticket: Ticket; auditEvents: AuditEvent[] }>(
      `/tickets/track/${encodeURIComponent(trackingCode)}`,
      { method: "GET" },
    );
  },
  create(payload: CreateTicketRequest) {
    return apiRequest<{ ticket: Ticket; auditEvent?: AuditEvent }>("/tickets", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  support(ticketId: string) {
    return apiRequest<{ ticket: Ticket }>(
      `/tickets/${encodeURIComponent(ticketId)}/support`,
      { method: "POST" },
    );
  },
  accept(ticketId: string, token: string) {
    return apiRequest<{ ticket: Ticket; auditEvent?: AuditEvent }>(
      `/tickets/${encodeURIComponent(ticketId)}/accept`,
      { method: "POST", token },
    );
  },
  updateStatus(
    ticketId: string,
    payload: { status: TicketStatus; publicNote?: string },
    token: string,
  ) {
    return apiRequest<{ ticket: Ticket; auditEvent?: AuditEvent }>(
      `/tickets/${encodeURIComponent(ticketId)}/status`,
      {
        method: "PATCH",
        token,
        body: JSON.stringify(payload),
      },
    );
  },
  complete(
    ticketId: string,
    payload: {
      resolutionNote: string;
      files: Array<{
        name: string;
        sizeKb: number;
        type: string;
        previewUrl?: string;
      }>;
    },
    token: string,
  ) {
    return apiRequest<{ ticket: Ticket; auditEvent?: AuditEvent }>(
      `/tickets/${encodeURIComponent(ticketId)}/complete`,
      {
        method: "POST",
        token,
        body: JSON.stringify(payload),
      },
    );
  },
  reopen(ticketId: string, reason: string, token: string) {
    return apiRequest<{ ticket: Ticket; auditEvent?: AuditEvent }>(
      `/tickets/${encodeURIComponent(ticketId)}/reopen`,
      {
        method: "POST",
        token,
        body: JSON.stringify({ reason }),
      },
    );
  },
  transfer(
    ticketId: string,
    payload: { targetAgencyId: string; reason: string },
    token: string,
  ) {
    return apiRequest<{ ticket: Ticket; auditEvent?: AuditEvent }>(
      `/tickets/${encodeURIComponent(ticketId)}/transfer`,
      {
        method: "POST",
        token,
        body: JSON.stringify(payload),
      },
    );
  },
  addNote(
    ticketId: string,
    payload: { publicNote: string; internalNote: string },
    token: string,
  ) {
    return apiRequest<{ auditEvent?: AuditEvent }>(
      `/tickets/${encodeURIComponent(ticketId)}/notes`,
      {
        method: "POST",
        token,
        body: JSON.stringify(payload),
      },
    );
  },
  addEvidence(
    ticketId: string,
    file: { name: string; sizeKb: number; type: string; previewUrl?: string },
    token: string,
  ) {
    return apiRequest<{ ticket: Ticket; auditEvent?: AuditEvent }>(
      `/tickets/${encodeURIComponent(ticketId)}/attachments`,
      {
        method: "POST",
        token,
        body: JSON.stringify(file),
      },
    );
  },
};

export const agenciesApi = {
  list() {
    return apiRequest<Agency[]>("/agencies", { method: "GET" });
  },
  create(
    payload: {
      code: string;
      name: string;
      shortName: string;
      description: string;
    },
    token: string,
  ) {
    return apiRequest<Agency>("/agencies", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },
  toggleActive(agencyId: string, token: string) {
    return apiRequest<Agency>(
      `/agencies/${encodeURIComponent(agencyId)}/toggle`,
      { method: "PATCH", token },
    );
  },
};

export const usersApi = {
  list(token: string) {
    return apiRequest<StaffUser[]>("/users", { method: "GET", token });
  },
  create(
    payload: {
      name: string;
      email: string;
      role: "ADMIN" | "OFFICER";
      agencyId?: string;
      title: string;
      initialPassword?: string;
    },
    token: string,
  ) {
    return apiRequest<StaffUser>("/users", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },
  toggleActive(userId: string, token: string) {
    return apiRequest<StaffUser>(
      `/users/${encodeURIComponent(userId)}/toggle`,
      { method: "PATCH", token },
    );
  },
};

export const triageRulesApi = {
  list() {
    return apiRequest<TriageRule[]>("/triage-rules", { method: "GET" });
  },
  create(
    payload: {
      keyword: string;
      category: string;
      agencyId: string;
      priority: TicketPriority;
      urgencyScore: number;
      slaMinutes: number;
    },
    token: string,
  ) {
    return apiRequest<TriageRule>("/triage-rules", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
  },
  toggleActive(ruleId: string, token: string) {
    return apiRequest<TriageRule>(
      `/triage-rules/${encodeURIComponent(ruleId)}/toggle`,
      { method: "PATCH", token },
    );
  },
  remove(ruleId: string, token: string) {
    return apiRequest<void>(`/triage-rules/${encodeURIComponent(ruleId)}`, {
      method: "DELETE",
      token,
    });
  },
};

export const settingsApi = {
  get() {
    return apiRequest<SystemSettings>("/settings", { method: "GET" });
  },
  update(payload: SystemSettings, token: string) {
    return apiRequest<SystemSettings>("/settings", {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    });
  },
};

export const auditApi = {
  list(token?: string | null) {
    return apiRequest<AuditEvent[]>("/audit-events", { method: "GET", token });
  },
};

export const bootstrapApi = {
  async fetchAll(token?: string | null): Promise<BootstrapPayload> {
    if (!isRemoteApiEnabled()) {
      throw new Error("Remote API is disabled");
    }
    const [agencies, triageRules, tickets, auditEvents, settings, users] =
      await Promise.all([
        agenciesApi.list(),
        triageRulesApi.list(),
        ticketsApi.list(token),
        auditApi.list(token),
        settingsApi.get(),
        token ? usersApi.list(token).catch(() => undefined) : Promise.resolve(undefined),
      ]);
    return {
      agencies,
      triageRules,
      tickets,
      auditEvents,
      settings,
      users,
    };
  },
};
