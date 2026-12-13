export type TicketStatus =
  | "NEW"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "REJECTED";

export type TicketPriority = "EMERGENCY" | "HIGH" | "MEDIUM" | "LOW";

export type SlaHealth =
  | "SAFE"
  | "WARNING"
  | "OVERDUE"
  | "COMPLETED_ONTIME"
  | "COMPLETED_LATE";

export type UserRole = "PUBLIC" | "OFFICER" | "ADMIN";

export type AuditEventType =
  | "CREATED"
  | "ACCEPTED"
  | "STATUS_CHANGED"
  | "TRANSFERRED"
  | "NOTE_ADDED"
  | "EVIDENCE_UPLOADED"
  | "ESCALATED"
  | "COMPLETED"
  | "REJECTED";

export interface TicketAttachment {
  id: string;
  name: string;
  sizeKb: number;
  type: string;
  uploadedAt: string;
  uploadedBy: "CITIZEN" | "OFFICER";
  previewUrl?: string;
}

export interface Agency {
  id: string;
  code: string;
  name: string;
  shortName: string;
  description: string;
  isActive: boolean;
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "OFFICER";
  agencyId?: string;
  title: string;
  isActive: boolean;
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

export interface TransferRecord {
  id: string;
  fromAgencyId: string;
  toAgencyId: string;
  reason: string;
  actorLabel: string;
  timestamp: string;
}

export interface AuditEvent {
  id: string;
  ticketId: string;
  ticketCode: string;
  sequence: number;
  timestamp: string;
  actorLabel: string;
  eventType: AuditEventType;
  publicSummary: string;
  internalNote?: string;
  prevHash: string;
  currentHash: string;
  expectedHash: string;
  payload: Record<string, string | number | boolean | null>;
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
  agencyId: string;
  priority: TicketPriority;
  urgencyScore: number;
  status: TicketStatus;
  isAnonymous: boolean;
  reporterName?: string;
  reporterContact?: string;
  createdAt: string;
  updatedAt: string;
  firstResponseAt?: string;
  completedAt?: string;
  slaMinutes: number;
  slaDeadline: string;
  isEscalated: boolean;
  escalationReason?: string;
  transferCount: number;
  transferHistory: TransferRecord[];
  supportCount: number;
  triageReason: string;
  matchedKeywords: string[];
  attachments: TicketAttachment[];
  resolutionAttachments: TicketAttachment[];
  resolutionNote?: string;
  rejectionReason?: string;
}

export interface SlaMetrics {
  health: SlaHealth;
  label: string;
  shortLabel: string;
  detail: string;
  utilizationPct: number;
  remainingMs: number;
  overdueMs: number;
}

export interface TriageResult {
  category: string;
  agencyId: string;
  priority: TicketPriority;
  urgencyScore: number;
  slaMinutes: number;
  matchedKeywords: string[];
  reason: string;
}

export interface SystemSettings {
  slaMethod: "CALENDAR_24_7" | "BUSINESS_HOURS";
  rateLimitPerMinute: number;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "info" | "error" | "warning";
}

export interface AppRoute {
  path: string;
  params: Record<string, string>;
  query: Record<string, string>;
}
