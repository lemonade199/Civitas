export type MockRole = "CITIZEN" | "OFFICER" | "ADMIN";

export type TicketStatus =
  | "NEW"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "REJECTED";

export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY";

export type SlaHealth =
  | "SAFE"
  | "WARNING"
  | "OVERDUE"
  | "COMPLETED_ONTIME"
  | "COMPLETED_LATE"
  | "REJECTED";

export interface Agency {
  id: string;
  code: string;
  name: string;
  shortName: string;
  description: string;
  isActive: boolean;
  createdAt: string;
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: "OFFICER" | "ADMIN";
  agencyId: string | null;
  isActive: boolean;
  lastActiveAt: string;
  avatarInitials: string;
}

export interface TicketEvidence {
  id: string;
  fileName: string;
  mimeType: string;
  fileSizeKb: number;
  uploadedAt: string;
  kind: "REPORT" | "COMPLETION";
  uploadedBy: string;
  previewLabel: string;
}

export interface TicketEvent {
  id: string;
  ticketId: string;
  eventType:
    | "TICKET_CREATED"
    | "TICKET_RECEIVED"
    | "STATUS_CHANGED"
    | "NOTE_ADDED"
    | "TRANSFERRED"
    | "CLASSIFICATION_CHANGED"
    | "EVIDENCE_ADDED"
    | "COMPLETED"
    | "REJECTED"
    | "SLA_CHANGED"
    | "ESCALATED";
  actorName: string;
  actorRole: "CITIZEN" | "OFFICER" | "ADMIN" | "SYSTEM";
  publicNote: string | null;
  internalNote: string | null;
  createdAt: string;
  meta?: Record<string, string | number>;
}

export interface TicketTransfer {
  id: string;
  fromAgencyId: string;
  toAgencyId: string;
  reason: string;
  note?: string;
  transferredBy: string;
  createdAt: string;
}

export interface Ticket {
  id: string;
  trackingCode: string;
  title: string;
  description: string;
  category: string;
  location: string;
  kelurahan: string;
  rtRw: string;
  priority: TicketPriority;
  status: TicketStatus;
  urgencyScore: number;
  triageReason: string;
  matchedKeywords: string[];
  agencyId: string;
  reporterName: string | null;
  reporterContact: string | null;
  isAnonymous: boolean;
  slaDurationMinutes: number;
  slaDeadline: string;
  isEscalated: boolean;
  escalatedAt?: string;
  escalationReason?: string;
  transferCount: number;
  supportCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  evidence: TicketEvidence[];
  events: TicketEvent[];
  transfers: TicketTransfer[];
}

export interface TriageRule {
  id: string;
  keyword: string;
  category: string;
  agencyId: string;
  priority: TicketPriority;
  urgencyScore: number;
  slaMinutes: number;
  isActive: boolean;
}

export interface AuditLogEntry {
  id: string;
  ticketId: string;
  trackingCode: string;
  sequenceNumber: number;
  eventType: string;
  actorName: string;
  timestamp: string;
  payload: Record<string, unknown>;
  prevHash: string;
  currentHash: string;
  expectedHash: string;
  isTampered?: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "default" | "success" | "warning" | "error";
}
