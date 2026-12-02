"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import {
  INITIAL_AGENCIES,
  INITIAL_TICKETS,
  INITIAL_TRIAGE_RULES,
  INITIAL_USERS,
  buildInitialAuditLogs,
} from "@/data/mock-data";
import { PRIORITY_SLA_MINUTES } from "@/lib/sla";
import { runSmartTriage } from "@/lib/triage";
import type {
  Agency,
  AuditLogEntry,
  MockRole,
  StaffUser,
  Ticket,
  TicketPriority,
  TicketStatus,
  ToastMessage,
  TriageRule,
} from "@/types/civitas";

export interface SubmitReportPayload {
  title: string;
  description: string;
  category: string;
  location: string;
  kelurahan: string;
  rtRw: string;
  reporterName: string;
  reporterContact: string;
  isAnonymous: boolean;
  files: Array<{ name: string; sizeKb: number; type: string }>;
}

interface CivitasContextValue {
  role: MockRole;
  setRole: (role: MockRole) => void;
  activeOfficerAgencyId: string;
  setActiveOfficerAgencyId: (agencyId: string) => void;
  tickets: Ticket[];
  agencies: Agency[];
  users: StaffUser[];
  triageRules: TriageRule[];
  auditLogs: AuditLogEntry[];
  supportedTicketIds: string[];
  recentSearches: string[];
  addRecentSearch: (code: string) => void;
  lastSubmittedTicket: Ticket | null;
  submitReport: (payload: SubmitReportPayload) => Ticket;
  supportTicket: (ticketId: string) => void;
  acceptTicket: (ticketId: string, actorName?: string) => void;
  updateTicketStatus: (
    ticketId: string,
    status: TicketStatus,
    publicNote: string,
    internalNote?: string,
    evidenceFileName?: string,
  ) => void;
  addTicketNote: (
    ticketId: string,
    publicNote: string,
    internalNote: string,
  ) => void;
  addTicketEvidence: (ticketId: string, fileName: string, kind: "REPORT" | "COMPLETION") => void;
  transferTicket: (
    ticketId: string,
    toAgencyId: string,
    reason: string,
    note?: string,
  ) => void;
  updateTicketSla: (
    ticketId: string,
    newPriority: TicketPriority,
    slaMinutes: number,
    reason: string,
  ) => void;
  addAgency: (agency: Omit<Agency, "id" | "createdAt">) => void;
  updateAgency: (id: string, patch: Partial<Agency>) => void;
  addUser: (user: Omit<StaffUser, "id" | "lastActiveAt" | "avatarInitials">) => void;
  updateUser: (id: string, patch: Partial<StaffUser>) => void;
  addTriageRule: (rule: Omit<TriageRule, "id">) => void;
  updateTriageRule: (id: string, patch: Partial<TriageRule>) => void;
  deleteTriageRule: (id: string) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
  resetDemoData: () => void;
}

const CivitasContext = createContext<CivitasContextValue | null>(null);

export function CivitasProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<MockRole>("CITIZEN");
  const [activeOfficerAgencyId, setActiveOfficerAgencyId] =
    useState<string>("ag-dishub");
  const [tickets, setTickets] = useState<Ticket[]>(INITIAL_TICKETS);
  const [agencies, setAgencies] = useState<Agency[]>(INITIAL_AGENCIES);
  const [users, setUsers] = useState<StaffUser[]>(INITIAL_USERS);
  const [triageRules, setTriageRules] =
    useState<TriageRule[]>(INITIAL_TRIAGE_RULES);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    buildInitialAuditLogs(INITIAL_TICKETS),
  );
  const [supportedTicketIds, setSupportedTicketIds] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([
    "CIV-2026-001",
    "CIV-2026-002",
    "CIV-2026-006",
    "CIV-2026-014",
  ]);
  const [lastSubmittedTicket, setLastSubmittedTicket] = useState<Ticket | null>(
    null,
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast],
  );

  const appendAudit = useCallback(
    (
      ticket: Ticket,
      eventType: string,
      actorName: string,
      payload: Record<string, unknown>,
    ) => {
      setAuditLogs((prev) => {
        const ticketLogs = prev.filter((l) => l.ticketId === ticket.id);
        const seq = ticketLogs.length + 1;
        const prevHash =
          ticketLogs[0]?.currentHash ??
          "0000000000000000000000000000000000000000000000000000000000000000";
        const hash = `${Math.abs(
          (prevHash + seq + eventType + Date.now())
            .split("")
            .reduce((a, b) => (a * 31 + b.charCodeAt(0)) | 0, 7),
        )
          .toString(16)
          .padStart(8, "0")}${Date.now().toString(16).padStart(12, "0")}`.padEnd(
          64,
          "a",
        );

        const entry: AuditLogEntry = {
          id: `aud-${ticket.trackingCode}-${seq}-${Date.now()}`,
          ticketId: ticket.id,
          trackingCode: ticket.trackingCode,
          sequenceNumber: seq,
          eventType,
          actorName,
          timestamp: new Date().toISOString(),
          payload,
          prevHash,
          currentHash: hash,
          expectedHash: hash,
          isTampered: false,
        };
        return [entry, ...prev];
      });
    },
    [],
  );

  const addRecentSearch = useCallback((code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setRecentSearches((prev) =>
      [clean, ...prev.filter((c) => c !== clean)].slice(0, 5),
    );
  }, []);

  const submitReport = useCallback(
    (payload: SubmitReportPayload): Ticket => {
      const triage = runSmartTriage(
        payload.title,
        payload.description,
        payload.category,
        triageRules,
      );
      const nextNum = tickets.length + 1;
      const trackingCode = `CIV-2026-${String(nextNum).padStart(3, "0")}`;
      const nowIso = new Date().toISOString();
      const deadlineIso = new Date(
        Date.now() + triage.slaMinutes * 60_000,
      ).toISOString();

      const newTicket: Ticket = {
        id: `tkt-${String(nextNum).padStart(3, "0")}`,
        trackingCode,
        title: payload.title,
        description: payload.description,
        category: triage.category,
        location: payload.location,
        kelurahan: payload.kelurahan,
        rtRw: payload.rtRw,
        priority: triage.priority,
        status: "NEW",
        urgencyScore: triage.urgencyScore,
        triageReason: triage.reason,
        matchedKeywords: triage.matchedKeywords,
        agencyId: triage.agencyId,
        reporterName: payload.isAnonymous ? null : payload.reporterName || null,
        reporterContact: payload.isAnonymous
          ? null
          : payload.reporterContact || null,
        isAnonymous: payload.isAnonymous,
        slaDurationMinutes: triage.slaMinutes,
        slaDeadline: deadlineIso,
        isEscalated: false,
        transferCount: 0,
        supportCount: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
        completedAt: null,
        evidence: payload.files.map((f, i) => ({
          id: `ev-new-${Date.now()}-${i}`,
          fileName: f.name,
          mimeType: f.type || "image/jpeg",
          fileSizeKb: f.sizeKb || 250,
          uploadedAt: nowIso,
          kind: "REPORT",
          uploadedBy: payload.isAnonymous
            ? "Pelapor Anonim"
            : payload.reporterName || "Warga",
          previewLabel: `Lampiran: ${f.name}`,
        })),
        events: [
          {
            id: `evt-new-${Date.now()}`,
            ticketId: `tkt-${String(nextNum).padStart(3, "0")}`,
            eventType: "TICKET_CREATED",
            actorName: payload.isAnonymous
              ? "Warga (Anonim)"
              : payload.reporterName || "Warga",
            actorRole: "CITIZEN",
            publicNote: `Laporan dikirim dan diklasifikasikan otomatis ke ${triage.category}.`,
            internalNote: null,
            createdAt: nowIso,
          },
        ],
        transfers: [],
      };

      setTickets((prev) => [newTicket, ...prev]);
      setLastSubmittedTicket(newTicket);
      appendAudit(newTicket, "TICKET_CREATED", "Warga", {
        trackingCode,
        category: newTicket.category,
        priority: newTicket.priority,
      });
      pushToast({
        title: "Laporan berhasil dikirim",
        description: `Kode tracking Anda: ${trackingCode}`,
        variant: "success",
      });

      return newTicket;
    },
    [appendAudit, pushToast, tickets.length, triageRules],
  );

  const supportTicket = useCallback(
    (ticketId: string) => {
      if (supportedTicketIds.includes(ticketId)) {
        pushToast({
          title: "Anda sudah mendukung laporan ini",
          variant: "warning",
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
        title: "Dukungan tercatat",
        description: "Support count bertambah dan menjadi faktor urgensi.",
        variant: "success",
      });
    },
    [pushToast, supportedTicketIds],
  );

  const acceptTicket = useCallback(
    (ticketId: string, actorName = "Petugas Instansi") => {
      const nowIso = new Date().toISOString();
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          const updated: Ticket = {
            ...t,
            status: "ACCEPTED",
            updatedAt: nowIso,
            events: [
              ...t.events,
              {
                id: `evt-${Date.now()}`,
                ticketId,
                eventType: "TICKET_RECEIVED",
                actorName,
                actorRole: "OFFICER",
                publicNote: "Laporan telah diterima oleh petugas instansi.",
                internalNote: "Tiket diterima untuk tindak lanjut.",
                createdAt: nowIso,
              },
            ],
          };
          appendAudit(updated, "TICKET_RECEIVED", actorName, {
            status: "ACCEPTED",
          });
          return updated;
        }),
      );
      pushToast({
        title: "Laporan diterima",
        description: "Status diperbarui menjadi Diterima.",
        variant: "success",
      });
    },
    [appendAudit, pushToast],
  );

  const updateTicketStatus = useCallback(
    (
      ticketId: string,
      status: TicketStatus,
      publicNote: string,
      internalNote = "",
      evidenceFileName?: string,
    ) => {
      const nowIso = new Date().toISOString();
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          const evType =
            status === "COMPLETED"
              ? "COMPLETED"
              : status === "REJECTED"
                ? "REJECTED"
                : "STATUS_CHANGED";

          const newEvidence = evidenceFileName
            ? [
                ...t.evidence,
                {
                  id: `ev-${Date.now()}`,
                  fileName: evidenceFileName,
                  mimeType: "image/jpeg",
                  fileSizeKb: 412,
                  uploadedAt: nowIso,
                  kind: "COMPLETION" as const,
                  uploadedBy: "Petugas Instansi",
                  previewLabel: `Bukti penanganan: ${evidenceFileName}`,
                },
              ]
            : t.evidence;

          const updated: Ticket = {
            ...t,
            status,
            updatedAt: nowIso,
            completedAt:
              status === "COMPLETED" || status === "REJECTED"
                ? nowIso
                : t.completedAt,
            evidence: newEvidence,
            events: [
              ...t.events,
              {
                id: `evt-${Date.now()}`,
                ticketId,
                eventType: evType,
                actorName: "Petugas Instansi",
                actorRole: "OFFICER",
                publicNote: publicNote || `Status diubah menjadi ${status}.`,
                internalNote: internalNote || null,
                createdAt: nowIso,
              },
            ],
          };
          appendAudit(updated, evType, "Petugas Instansi", {
            from: t.status,
            to: status,
          });
          return updated;
        }),
      );
      pushToast({
        title: `Status diperbarui ke ${status}`,
        variant: "success",
      });
    },
    [appendAudit, pushToast],
  );

  const addTicketNote = useCallback(
    (ticketId: string, publicNote: string, internalNote: string) => {
      const nowIso = new Date().toISOString();
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          const updated: Ticket = {
            ...t,
            updatedAt: nowIso,
            events: [
              ...t.events,
              {
                id: `evt-${Date.now()}`,
                ticketId,
                eventType: "NOTE_ADDED",
                actorName: "Petugas Instansi",
                actorRole: "OFFICER",
                publicNote: publicNote || null,
                internalNote: internalNote || null,
                createdAt: nowIso,
              },
            ],
          };
          appendAudit(updated, "NOTE_ADDED", "Petugas Instansi", {
            hasPublicNote: Boolean(publicNote),
            hasInternalNote: Boolean(internalNote),
          });
          return updated;
        }),
      );
      pushToast({ title: "Catatan ditambahkan", variant: "success" });
    },
    [appendAudit, pushToast],
  );

  const addTicketEvidence = useCallback(
    (ticketId: string, fileName: string, kind: "REPORT" | "COMPLETION") => {
      const nowIso = new Date().toISOString();
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          const updated: Ticket = {
            ...t,
            updatedAt: nowIso,
            evidence: [
              ...t.evidence,
              {
                id: `ev-${Date.now()}`,
                fileName,
                mimeType: "image/jpeg",
                fileSizeKb: 365,
                uploadedAt: nowIso,
                kind,
                uploadedBy: "Petugas Instansi",
                previewLabel: `Lampiran: ${fileName}`,
              },
            ],
            events: [
              ...t.events,
              {
                id: `evt-${Date.now()}`,
                ticketId,
                eventType: "EVIDENCE_ADDED",
                actorName: "Petugas Instansi",
                actorRole: "OFFICER",
                publicNote: `Bukti baru diunggah (${fileName}).`,
                internalNote: null,
                createdAt: nowIso,
              },
            ],
          };
          appendAudit(updated, "EVIDENCE_ADDED", "Petugas Instansi", {
            fileName,
          });
          return updated;
        }),
      );
      pushToast({
        title: "Bukti berhasil diunggah",
        description: fileName,
        variant: "success",
      });
    },
    [appendAudit, pushToast],
  );

  const transferTicket = useCallback(
    (ticketId: string, toAgencyId: string, reason: string, note = "") => {
      const nowIso = new Date().toISOString();
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          const targetAgency = agencies.find((a) => a.id === toAgencyId);
          const updated: Ticket = {
            ...t,
            agencyId: toAgencyId,
            transferCount: t.transferCount + 1,
            updatedAt: nowIso,
            transfers: [
              ...t.transfers,
              {
                id: `tr-${Date.now()}`,
                fromAgencyId: t.agencyId,
                toAgencyId,
                reason,
                note,
                transferredBy: "Petugas Instansi",
                createdAt: nowIso,
              },
            ],
            events: [
              ...t.events,
              {
                id: `evt-${Date.now()}`,
                ticketId,
                eventType: "TRANSFERRED",
                actorName: "Petugas Instansi",
                actorRole: "OFFICER",
                publicNote: `Laporan dialihkan ke ${targetAgency?.name ?? toAgencyId}. Alasan: ${reason}. SLA tetap berjalan.`,
                internalNote: note || null,
                createdAt: nowIso,
              },
            ],
          };
          appendAudit(updated, "TRANSFERRED", "Petugas Instansi", {
            fromAgencyId: t.agencyId,
            toAgencyId,
            reason,
            slaReset: false,
          });
          return updated;
        }),
      );
      pushToast({
        title: "Laporan berhasil dialihkan",
        description: "Transfer tercatat pada timeline dan SLA tidak di-reset.",
        variant: "success",
      });
    },
    [agencies, appendAudit, pushToast],
  );

  const updateTicketSla = useCallback(
    (
      ticketId: string,
      newPriority: TicketPriority,
      slaMinutes: number,
      reason: string,
    ) => {
      const nowIso = new Date().toISOString();
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          const createdMs = new Date(t.createdAt).getTime();
          const newDeadline = new Date(
            createdMs + slaMinutes * 60_000,
          ).toISOString();
          const updated: Ticket = {
            ...t,
            priority: newPriority,
            slaDurationMinutes: slaMinutes,
            slaDeadline: newDeadline,
            updatedAt: nowIso,
            events: [
              ...t.events,
              {
                id: `evt-${Date.now()}`,
                ticketId,
                eventType: "SLA_CHANGED",
                actorName: "Admin Platform",
                actorRole: "ADMIN",
                publicNote: `Prioritas/SLA disesuaikan (${newPriority}). Alasan: ${reason}`,
                internalNote: `SLA baru: ${slaMinutes} menit`,
                createdAt: nowIso,
              },
            ],
          };
          appendAudit(updated, "SLA_CHANGED", "Admin Platform", {
            newPriority,
            slaMinutes,
            reason,
          });
          return updated;
        }),
      );
      pushToast({
        title: "SLA & Prioritas diperbarui",
        variant: "success",
      });
    },
    [appendAudit, pushToast],
  );

  const addAgency = useCallback(
    (agency: Omit<Agency, "id" | "createdAt">) => {
      setAgencies((prev) => [
        ...prev,
        {
          ...agency,
          id: `ag-${Date.now()}`,
          createdAt: new Date().toISOString(),
        },
      ]);
      pushToast({ title: "Instansi baru ditambahkan", variant: "success" });
    },
    [pushToast],
  );

  const updateAgency = useCallback(
    (id: string, patch: Partial<Agency>) => {
      setAgencies((prev) =>
        prev.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      );
      pushToast({ title: "Data instansi diperbarui", variant: "success" });
    },
    [pushToast],
  );

  const addUser = useCallback(
    (user: Omit<StaffUser, "id" | "lastActiveAt" | "avatarInitials">) => {
      const initials = user.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
      setUsers((prev) => [
        ...prev,
        {
          ...user,
          id: `usr-${Date.now()}`,
          lastActiveAt: new Date().toISOString(),
          avatarInitials: initials || "ST",
        },
      ]);
      pushToast({ title: "Pengguna baru ditambahkan", variant: "success" });
    },
    [pushToast],
  );

  const updateUser = useCallback(
    (id: string, patch: Partial<StaffUser>) => {
      setUsers((prev) =>
        prev.map((u) => (u.id === id ? { ...u, ...patch } : u)),
      );
      pushToast({ title: "Data pengguna diperbarui", variant: "success" });
    },
    [pushToast],
  );

  const addTriageRule = useCallback(
    (rule: Omit<TriageRule, "id">) => {
      setTriageRules((prev) => [
        {
          ...rule,
          id: `rule-${Date.now()}`,
          slaMinutes: rule.slaMinutes || PRIORITY_SLA_MINUTES[rule.priority],
        },
        ...prev,
      ]);
      pushToast({ title: "Aturan klasifikasi ditambahkan", variant: "success" });
    },
    [pushToast],
  );

  const updateTriageRule = useCallback(
    (id: string, patch: Partial<TriageRule>) => {
      setTriageRules((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      );
      pushToast({ title: "Aturan klasifikasi diperbarui", variant: "success" });
    },
    [pushToast],
  );

  const deleteTriageRule = useCallback(
    (id: string) => {
      setTriageRules((prev) => prev.filter((r) => r.id !== id));
      pushToast({ title: "Aturan klasifikasi dihapus", variant: "warning" });
    },
    [pushToast],
  );

  const resetDemoData = useCallback(() => {
    setTickets(INITIAL_TICKETS);
    setAgencies(INITIAL_AGENCIES);
    setUsers(INITIAL_USERS);
    setTriageRules(INITIAL_TRIAGE_RULES);
    setAuditLogs(buildInitialAuditLogs(INITIAL_TICKETS));
    setSupportedTicketIds([]);
    pushToast({
      title: "Data simulasi di-reset",
      description: "Seluruh tiket, SLA, dan audit log kembali ke kondisi awal.",
      variant: "default",
    });
  }, [pushToast]);

  return (
    <CivitasContext.Provider
      value={{
        role,
        setRole,
        activeOfficerAgencyId,
        setActiveOfficerAgencyId,
        tickets,
        agencies,
        users,
        triageRules,
        auditLogs,
        supportedTicketIds,
        recentSearches,
        addRecentSearch,
        lastSubmittedTicket,
        submitReport,
        supportTicket,
        acceptTicket,
        updateTicketStatus,
        addTicketNote,
        addTicketEvidence,
        transferTicket,
        updateTicketSla,
        addAgency,
        updateAgency,
        addUser,
        updateUser,
        addTriageRule,
        updateTriageRule,
        deleteTriageRule,
        toasts,
        pushToast,
        dismissToast,
        resetDemoData,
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
