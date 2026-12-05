export type UserRole = "ADMIN" | "OFFICER";

export type TicketStatus =
  | "NEW"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "REJECTED";

export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY";

export type EvidenceKind = "REPORT" | "COMPLETION";

export interface Agency {
  id: string;
  name: string;
  code: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  agency_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Ticket {
  id: string;
  tracking_code: string;
  title: string;
  description: string;
  category: string;
  location_text: string;
  priority: TicketPriority;
  status: TicketStatus;
  urgency_score: number;
  triage_reason: string | null;
  matched_keywords: string[];
  agency_id: string;
  is_anonymous: boolean;
  sla_duration_minutes: number;
  sla_deadline: string;
  is_escalated: boolean;
  escalated_at: string | null;
  escalation_reason: string | null;
  transfer_count: number;
  support_count: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  idempotency_key?: string | null;
}

export interface TicketReporter {
  ticket_id: string;
  reporter_name: string | null;
  reporter_contact: string | null;
  created_at: string;
}

export interface TicketEvidence {
  id: string;
  ticket_id: string;
  kind: EvidenceKind;
  is_public: boolean;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  uploaded_by: string | null;
  uploaded_at: string;
}

export interface TicketEvent {
  id: string;
  ticket_id: string;
  actor_id: string | null;
  event_type: string;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  public_note: string | null;
  internal_note: string | null;
  created_at: string;
}

export interface TicketTransfer {
  id: string;
  ticket_id: string;
  from_agency_id: string;
  to_agency_id: string;
  reason: string;
  transferred_by: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  ticket_id: string;
  sequence_number: number;
  event_type: string;
  payload: Record<string, unknown>;
  actor_id: string | null;
  prev_hash: string;
  current_hash: string;
  created_at: string;
}

export interface TriageRule {
  id: string;
  keyword: string;
  category: string;
  agency_id: string;
  priority: TicketPriority;
  urgency_score: number;
  sla_minutes: number;
  is_active: boolean;
  created_at: string;
}

export interface TicketSupport {
  id: string;
  ticket_id: string;
  fingerprint: string;
  created_at: string;
}

export interface SystemSetting {
  key: string;
  value: unknown;
  updated_by: string | null;
  updated_at: string;
}
