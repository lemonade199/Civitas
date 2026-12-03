-- Civitas Sprint 1: Core Schema, Relations, Indexes, Triggers, RLS, and Private Storage
-- Target: Supabase PostgreSQL

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Enums
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('ADMIN', 'OFFICER');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ticket_priority') THEN
    CREATE TYPE public.ticket_priority AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'EMERGENCY');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ticket_status') THEN
    CREATE TYPE public.ticket_status AS ENUM ('NEW', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'evidence_kind') THEN
    CREATE TYPE public.evidence_kind AS ENUM ('REPORT', 'COMPLETION');
  END IF;
END
$$;

-- 2. Tables
CREATE TABLE IF NOT EXISTS public.agencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE CHECK (code = upper(code) AND length(trim(code)) > 0),
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  role public.user_role NOT NULL DEFAULT 'OFFICER',
  agency_id uuid REFERENCES public.agencies(id) ON DELETE RESTRICT,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  location_text text NOT NULL,
  priority public.ticket_priority NOT NULL DEFAULT 'MEDIUM',
  status public.ticket_status NOT NULL DEFAULT 'NEW',
  urgency_score integer NOT NULL DEFAULT 50 CHECK (urgency_score >= 0 AND urgency_score <= 100),
  triage_reason text,
  matched_keywords text[] NOT NULL DEFAULT '{}',
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE RESTRICT,
  is_anonymous boolean NOT NULL DEFAULT false,
  sla_duration_minutes integer NOT NULL CHECK (sla_duration_minutes > 0),
  sla_deadline timestamptz NOT NULL,
  is_escalated boolean NOT NULL DEFAULT false,
  escalated_at timestamptz,
  escalation_reason text,
  transfer_count integer NOT NULL DEFAULT 0 CHECK (transfer_count >= 0),
  support_count integer NOT NULL DEFAULT 1 CHECK (support_count >= 0),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Separate private reporter PII from public ticket fields
CREATE TABLE IF NOT EXISTS public.ticket_reporters (
  ticket_id uuid PRIMARY KEY REFERENCES public.tickets(id) ON DELETE CASCADE,
  reporter_name text,
  reporter_contact text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ticket_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  kind public.evidence_kind NOT NULL DEFAULT 'REPORT',
  is_public boolean NOT NULL DEFAULT false,
  storage_path text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  file_size bigint NOT NULL CHECK (file_size > 0),
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  old_value jsonb,
  new_value jsonb,
  public_note text,
  internal_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ticket_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  from_agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE RESTRICT,
  to_agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(trim(reason)) > 0),
  transferred_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (from_agency_id <> to_agency_id)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  sequence_number bigint NOT NULL CHECK (sequence_number > 0),
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  prev_hash text NOT NULL,
  current_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ticket_id, sequence_number)
);

CREATE TABLE IF NOT EXISTS public.triage_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword text NOT NULL,
  category text NOT NULL,
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE RESTRICT,
  priority public.ticket_priority NOT NULL DEFAULT 'MEDIUM',
  urgency_score integer NOT NULL DEFAULT 60 CHECK (urgency_score >= 0 AND urgency_score <= 100),
  sla_minutes integer NOT NULL CHECK (sla_minutes > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS triage_rules_keyword_lower_idx
  ON public.triage_rules (lower(keyword));

CREATE TABLE IF NOT EXISTS public.ticket_supports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  fingerprint text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ticket_id, fingerprint)
);

CREATE TABLE IF NOT EXISTS public.system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_agency_id ON public.profiles(agency_id);
CREATE INDEX IF NOT EXISTS idx_tickets_agency_status ON public.tickets(agency_id, status);
CREATE INDEX IF NOT EXISTS idx_tickets_status_sla_deadline ON public.tickets(status, sla_deadline);
CREATE INDEX IF NOT EXISTS idx_tickets_escalated_true ON public.tickets(is_escalated) WHERE is_escalated = true;
CREATE INDEX IF NOT EXISTS idx_tickets_created_at_desc ON public.tickets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ticket_events_ticket_created ON public.ticket_events(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ticket_evidence_ticket_id ON public.ticket_evidence(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_transfers_ticket_created ON public.ticket_transfers(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_ticket_seq ON public.audit_logs(ticket_id, sequence_number);

-- 4. Triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tickets_updated_at ON public.tickets;
CREATE TRIGGER trg_tickets_updated_at
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_system_settings_updated_at ON public.system_settings;
CREATE TRIGGER trg_system_settings_updated_at
  BEFORE UPDATE ON public.system_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs are append-only';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- 5. SECURITY DEFINER RLS Helpers (avoid RLS recursion on profiles)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_agency_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT agency_id
  FROM public.profiles
  WHERE id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'ADMIN', false);
$$;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() IN ('ADMIN', 'OFFICER');
$$;

-- 6. Row Level Security
ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_reporters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.triage_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_supports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- agencies
DROP POLICY IF EXISTS agencies_public_select_active ON public.agencies;
CREATE POLICY agencies_public_select_active ON public.agencies
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS agencies_admin_all ON public.agencies;
CREATE POLICY agencies_admin_all ON public.agencies
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- profiles (non-admins can only read their own row; cannot self-promote or change agency/is_active)
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- tickets (admin cross-agency; active officer scoped to their agency; no anon access; no delete)
DROP POLICY IF EXISTS tickets_admin_select ON public.tickets;
CREATE POLICY tickets_admin_select ON public.tickets
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS tickets_admin_insert ON public.tickets;
CREATE POLICY tickets_admin_insert ON public.tickets
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS tickets_admin_update ON public.tickets;
CREATE POLICY tickets_admin_update ON public.tickets
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS tickets_officer_select ON public.tickets;
CREATE POLICY tickets_officer_select ON public.tickets
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() = 'OFFICER'
    AND public.current_user_agency_id() IS NOT NULL
    AND agency_id = public.current_user_agency_id()
  );

DROP POLICY IF EXISTS tickets_officer_update ON public.tickets;
CREATE POLICY tickets_officer_update ON public.tickets
  FOR UPDATE TO authenticated
  USING (
    public.current_user_role() = 'OFFICER'
    AND public.current_user_agency_id() IS NOT NULL
    AND agency_id = public.current_user_agency_id()
  )
  WITH CHECK (public.current_user_role() = 'OFFICER');

-- ticket_reporters (staff read scoped; writes via server service-role only)
DROP POLICY IF EXISTS ticket_reporters_staff_select ON public.ticket_reporters;
CREATE POLICY ticket_reporters_staff_select ON public.ticket_reporters
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR (
      public.current_user_role() = 'OFFICER'
      AND EXISTS (
        SELECT 1 FROM public.tickets t
        WHERE t.id = ticket_reporters.ticket_id
          AND t.agency_id = public.current_user_agency_id()
      )
    )
  );

-- ticket_evidence (staff select/insert scoped to agency or admin)
DROP POLICY IF EXISTS ticket_evidence_staff_select ON public.ticket_evidence;
CREATE POLICY ticket_evidence_staff_select ON public.ticket_evidence
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR (
      public.current_user_role() = 'OFFICER'
      AND EXISTS (
        SELECT 1 FROM public.tickets t
        WHERE t.id = ticket_evidence.ticket_id
          AND t.agency_id = public.current_user_agency_id()
      )
    )
  );

DROP POLICY IF EXISTS ticket_evidence_staff_insert ON public.ticket_evidence;
CREATE POLICY ticket_evidence_staff_insert ON public.ticket_evidence
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (
      public.current_user_role() = 'OFFICER'
      AND EXISTS (
        SELECT 1 FROM public.tickets t
        WHERE t.id = ticket_evidence.ticket_id
          AND t.agency_id = public.current_user_agency_id()
      )
    )
  );

-- ticket_events (append-only for staff scoped to agency or admin)
DROP POLICY IF EXISTS ticket_events_staff_select ON public.ticket_events;
CREATE POLICY ticket_events_staff_select ON public.ticket_events
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR (
      public.current_user_role() = 'OFFICER'
      AND EXISTS (
        SELECT 1 FROM public.tickets t
        WHERE t.id = ticket_events.ticket_id
          AND t.agency_id = public.current_user_agency_id()
      )
    )
  );

DROP POLICY IF EXISTS ticket_events_staff_insert ON public.ticket_events;
CREATE POLICY ticket_events_staff_insert ON public.ticket_events
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (
      public.current_user_role() = 'OFFICER'
      AND EXISTS (
        SELECT 1 FROM public.tickets t
        WHERE t.id = ticket_events.ticket_id
          AND t.agency_id = public.current_user_agency_id()
      )
    )
  );

-- ticket_transfers (append-only for staff scoped to agency or admin)
DROP POLICY IF EXISTS ticket_transfers_staff_select ON public.ticket_transfers;
CREATE POLICY ticket_transfers_staff_select ON public.ticket_transfers
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR (
      public.current_user_role() = 'OFFICER'
      AND EXISTS (
        SELECT 1 FROM public.tickets t
        WHERE t.id = ticket_transfers.ticket_id
          AND t.agency_id = public.current_user_agency_id()
      )
    )
  );

DROP POLICY IF EXISTS ticket_transfers_staff_insert ON public.ticket_transfers;
CREATE POLICY ticket_transfers_staff_insert ON public.ticket_transfers
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (
      public.current_user_role() = 'OFFICER'
      AND EXISTS (
        SELECT 1 FROM public.tickets t
        WHERE t.id = ticket_transfers.ticket_id
          AND t.agency_id = public.current_user_agency_id()
      )
    )
  );

-- audit_logs (admin read-only; writes strictly via server service-role)
DROP POLICY IF EXISTS audit_logs_admin_select ON public.audit_logs;
CREATE POLICY audit_logs_admin_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- triage_rules
DROP POLICY IF EXISTS triage_rules_staff_select ON public.triage_rules;
CREATE POLICY triage_rules_staff_select ON public.triage_rules
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS triage_rules_admin_all ON public.triage_rules;
CREATE POLICY triage_rules_admin_all ON public.triage_rules
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ticket_supports (admin read; writes via server service-role)
DROP POLICY IF EXISTS ticket_supports_admin_select ON public.ticket_supports;
CREATE POLICY ticket_supports_admin_select ON public.ticket_supports
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- system_settings
DROP POLICY IF EXISTS system_settings_staff_select ON public.system_settings;
CREATE POLICY system_settings_staff_select ON public.system_settings
  FOR SELECT TO authenticated
  USING (public.is_active_staff());

DROP POLICY IF EXISTS system_settings_admin_all ON public.system_settings;
CREATE POLICY system_settings_admin_all ON public.system_settings
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 7. Private Storage Bucket for Evidence
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ticket-evidence',
  'ticket-evidence',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS storage_ticket_evidence_staff_select ON storage.objects;
CREATE POLICY storage_ticket_evidence_staff_select ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'ticket-evidence' AND public.is_active_staff());

DROP POLICY IF EXISTS storage_ticket_evidence_staff_insert ON storage.objects;
CREATE POLICY storage_ticket_evidence_staff_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'ticket-evidence' AND public.is_active_staff());
