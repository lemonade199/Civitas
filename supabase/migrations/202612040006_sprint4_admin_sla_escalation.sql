-- Civitas Sprint 4: SLA Monitoring, Automatic Escalation, Admin Operations & Hardening
-- Run after 202612030001..202612040005

-- 1. SEC-05: Revoke direct ADMIN write RLS policies on ticket/event/transfer/evidence/storage
-- All ticket mutations (both Officer and Admin) must go through audited service_role atomic RPCs.
DROP POLICY IF EXISTS tickets_admin_insert ON public.tickets;
DROP POLICY IF EXISTS tickets_admin_update ON public.tickets;
DROP POLICY IF EXISTS ticket_events_staff_insert ON public.ticket_events;
DROP POLICY IF EXISTS ticket_transfers_staff_insert ON public.ticket_transfers;
DROP POLICY IF EXISTS ticket_evidence_staff_insert ON public.ticket_evidence;
DROP POLICY IF EXISTS storage_ticket_evidence_staff_insert ON storage.objects;

-- 2. BE-10, BE-13, SEC-14: Audit & database integrity hardening
ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_actor_id_fkey;

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_actor_id_fkey
  FOREIGN KEY (actor_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;

DROP TRIGGER IF EXISTS trg_audit_logs_no_truncate ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_no_truncate
  BEFORE TRUNCATE ON public.audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION public.prevent_audit_log_mutation();

REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('ADMIN', 'OFFICER'), false);
$$;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_officer_agency_chk;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_officer_agency_chk
  CHECK (role = 'ADMIN' OR agency_id IS NOT NULL);

-- Index hygiene & hot-path indexes for Officer/Admin/Escalation queries
DROP INDEX IF EXISTS public.idx_audit_logs_ticket_seq;

CREATE INDEX IF NOT EXISTS idx_tickets_agency_created_desc
  ON public.tickets (agency_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tickets_active_escalation
  ON public.tickets (sla_deadline)
  WHERE status IN ('NEW', 'ACCEPTED', 'IN_PROGRESS') AND is_escalated = false;

DROP INDEX IF EXISTS public.triage_rules_keyword_lower_idx;

CREATE UNIQUE INDEX IF NOT EXISTS triage_rules_keyword_trimmed_lower_uidx
  ON public.triage_rules (lower(btrim(keyword)));

-- 3. Atomic RPC: Admin SLA Update (FR-04) with mandatory reason + SHA-256 audit log
CREATE OR REPLACE FUNCTION public.admin_update_ticket_sla_atomic(
  p_ticket_id uuid,
  p_actor_id uuid,
  p_new_sla_duration_minutes integer,
  p_new_sla_deadline timestamptz,
  p_reason text,
  p_audit_payload jsonb,
  p_prev_hash text,
  p_current_hash text,
  p_expected_seq bigint,
  p_now timestamptz
)
RETURNS TABLE (result_status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status public.ticket_status;
  v_old_duration integer;
  v_old_deadline timestamptz;
  v_latest_seq bigint;
  v_latest_hash text;
  v_clean_reason text;
BEGIN
  v_clean_reason := btrim(COALESCE(p_reason, ''));
  IF length(v_clean_reason) < 5 THEN
    RETURN QUERY SELECT 'INVALID_REASON'::text;
    RETURN;
  END IF;

  IF p_new_sla_duration_minutes IS NULL OR p_new_sla_duration_minutes <= 0 THEN
    RETURN QUERY SELECT 'INVALID_SLA'::text;
    RETURN;
  END IF;

  SELECT t.status, t.sla_duration_minutes, t.sla_deadline
  INTO v_status, v_old_duration, v_old_deadline
  FROM public.tickets t
  WHERE t.id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text;
    RETURN;
  END IF;

  IF v_status IN ('COMPLETED', 'REJECTED') THEN
    RETURN QUERY SELECT 'CLOSED'::text;
    RETURN;
  END IF;

  SELECT al.sequence_number, al.current_hash
  INTO v_latest_seq, v_latest_hash
  FROM public.audit_logs al
  WHERE al.ticket_id = p_ticket_id
  ORDER BY al.sequence_number DESC
  LIMIT 1;

  v_latest_seq := COALESCE(v_latest_seq, 0);
  v_latest_hash := COALESCE(v_latest_hash, repeat('0', 64));

  IF p_expected_seq <> v_latest_seq + 1 OR p_prev_hash <> v_latest_hash THEN
    RAISE EXCEPTION 'Audit sequence/hash conflict' USING ERRCODE = '23505';
  END IF;

  UPDATE public.tickets
  SET
    sla_duration_minutes = p_new_sla_duration_minutes,
    sla_deadline = p_new_sla_deadline,
    updated_at = p_now
  WHERE id = p_ticket_id;

  INSERT INTO public.ticket_events (
    ticket_id,
    actor_id,
    event_type,
    old_value,
    new_value,
    public_note,
    created_at
  ) VALUES (
    p_ticket_id,
    p_actor_id,
    'SLA_CHANGED',
    jsonb_build_object(
      'sla_duration_minutes', v_old_duration,
      'sla_deadline', v_old_deadline
    ),
    jsonb_build_object(
      'sla_duration_minutes', p_new_sla_duration_minutes,
      'sla_deadline', p_new_sla_deadline,
      'reason', v_clean_reason
    ),
    'Target SLA diperbarui oleh administrator. Alasan: ' || v_clean_reason,
    p_now
  );

  INSERT INTO public.audit_logs (
    ticket_id,
    sequence_number,
    event_type,
    payload,
    actor_id,
    prev_hash,
    current_hash,
    created_at
  ) VALUES (
    p_ticket_id,
    p_expected_seq,
    'SLA_CHANGED',
    p_audit_payload,
    p_actor_id,
    p_prev_hash,
    p_current_hash,
    p_now
  );

  RETURN QUERY SELECT 'OK'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_ticket_sla_atomic(
  uuid, uuid, integer, timestamptz, text, jsonb, text, text, bigint, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_update_ticket_sla_atomic(
  uuid, uuid, integer, timestamptz, text, jsonb, text, text, bigint, timestamptz
) TO service_role;

-- 4. Atomic RPC: Admin Classification Correction (FR-02 & FR-07) preserving SLA
CREATE OR REPLACE FUNCTION public.admin_update_classification_atomic(
  p_ticket_id uuid,
  p_actor_id uuid,
  p_category text,
  p_priority public.ticket_priority,
  p_urgency_score integer,
  p_agency_id uuid,
  p_reason text,
  p_audit_payload jsonb,
  p_prev_hash text,
  p_current_hash text,
  p_expected_seq bigint,
  p_now timestamptz
)
RETURNS TABLE (result_status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status public.ticket_status;
  v_old_category text;
  v_old_priority public.ticket_priority;
  v_old_urgency integer;
  v_old_agency_id uuid;
  v_latest_seq bigint;
  v_latest_hash text;
  v_clean_reason text;
BEGIN
  v_clean_reason := btrim(COALESCE(p_reason, ''));
  IF length(v_clean_reason) < 5 THEN
    RETURN QUERY SELECT 'INVALID_REASON'::text;
    RETURN;
  END IF;

  SELECT t.status, t.category, t.priority, t.urgency_score, t.agency_id
  INTO v_status, v_old_category, v_old_priority, v_old_urgency, v_old_agency_id
  FROM public.tickets t
  WHERE t.id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text;
    RETURN;
  END IF;

  IF v_status IN ('COMPLETED', 'REJECTED') THEN
    RETURN QUERY SELECT 'CLOSED'::text;
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.agencies
    WHERE id = p_agency_id AND is_active = true
  ) THEN
    RETURN QUERY SELECT 'TARGET_INACTIVE'::text;
    RETURN;
  END IF;

  SELECT al.sequence_number, al.current_hash
  INTO v_latest_seq, v_latest_hash
  FROM public.audit_logs al
  WHERE al.ticket_id = p_ticket_id
  ORDER BY al.sequence_number DESC
  LIMIT 1;

  v_latest_seq := COALESCE(v_latest_seq, 0);
  v_latest_hash := COALESCE(v_latest_hash, repeat('0', 64));

  IF p_expected_seq <> v_latest_seq + 1 OR p_prev_hash <> v_latest_hash THEN
    RAISE EXCEPTION 'Audit sequence/hash conflict' USING ERRCODE = '23505';
  END IF;

  UPDATE public.tickets
  SET
    category = p_category,
    priority = p_priority,
    urgency_score = p_urgency_score,
    agency_id = p_agency_id,
    triage_reason = 'Koreksi klasifikasi oleh Admin: ' || v_clean_reason,
    transfer_count = CASE
      WHEN agency_id <> p_agency_id THEN transfer_count + 1
      ELSE transfer_count
    END,
    updated_at = p_now
  WHERE id = p_ticket_id;

  IF v_old_agency_id <> p_agency_id THEN
    INSERT INTO public.ticket_transfers (
      ticket_id,
      from_agency_id,
      to_agency_id,
      reason,
      transferred_by,
      created_at
    ) VALUES (
      p_ticket_id,
      v_old_agency_id,
      p_agency_id,
      'Koreksi klasifikasi: ' || v_clean_reason,
      p_actor_id,
      p_now
    );
  END IF;

  INSERT INTO public.ticket_events (
    ticket_id,
    actor_id,
    event_type,
    old_value,
    new_value,
    public_note,
    created_at
  ) VALUES (
    p_ticket_id,
    p_actor_id,
    'CLASSIFICATION_CHANGED',
    jsonb_build_object(
      'category', v_old_category,
      'priority', v_old_priority::text,
      'urgency_score', v_old_urgency,
      'agency_id', v_old_agency_id::text
    ),
    jsonb_build_object(
      'category', p_category,
      'priority', p_priority::text,
      'urgency_score', p_urgency_score,
      'agency_id', p_agency_id::text,
      'reason', v_clean_reason
    ),
    'Klasifikasi laporan diperbarui oleh administrator. Alasan: ' || v_clean_reason,
    p_now
  );

  INSERT INTO public.audit_logs (
    ticket_id,
    sequence_number,
    event_type,
    payload,
    actor_id,
    prev_hash,
    current_hash,
    created_at
  ) VALUES (
    p_ticket_id,
    p_expected_seq,
    'CLASSIFICATION_CHANGED',
    p_audit_payload,
    p_actor_id,
    p_prev_hash,
    p_current_hash,
    p_now
  );

  RETURN QUERY SELECT 'OK'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_classification_atomic(
  uuid, uuid, text, public.ticket_priority, integer, uuid, text, jsonb, text, text, bigint, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_update_classification_atomic(
  uuid, uuid, text, public.ticket_priority, integer, uuid, text, jsonb, text, text, bigint, timestamptz
) TO service_role;

-- 5. Atomic RPC: Idempotent Automatic Escalation (FR-08)
CREATE OR REPLACE FUNCTION public.admin_escalate_ticket_atomic(
  p_ticket_id uuid,
  p_actor_id uuid,
  p_reason text,
  p_audit_payload jsonb,
  p_prev_hash text,
  p_current_hash text,
  p_expected_seq bigint,
  p_now timestamptz
)
RETURNS TABLE (result_status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status public.ticket_status;
  v_is_escalated boolean;
  v_sla_deadline timestamptz;
  v_latest_seq bigint;
  v_latest_hash text;
  v_clean_reason text;
BEGIN
  v_clean_reason := COALESCE(NULLIF(btrim(COALESCE(p_reason, '')), ''), 'Melewati batas waktu SLA 100%');

  SELECT t.status, t.is_escalated, t.sla_deadline
  INTO v_status, v_is_escalated, v_sla_deadline
  FROM public.tickets t
  WHERE t.id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text;
    RETURN;
  END IF;

  IF v_status IN ('COMPLETED', 'REJECTED') THEN
    RETURN QUERY SELECT 'CLOSED'::text;
    RETURN;
  END IF;

  IF v_is_escalated THEN
    RETURN QUERY SELECT 'ALREADY_ESCALATED'::text;
    RETURN;
  END IF;

  IF v_sla_deadline > p_now THEN
    RETURN QUERY SELECT 'NOT_OVERDUE'::text;
    RETURN;
  END IF;

  SELECT al.sequence_number, al.current_hash
  INTO v_latest_seq, v_latest_hash
  FROM public.audit_logs al
  WHERE al.ticket_id = p_ticket_id
  ORDER BY al.sequence_number DESC
  LIMIT 1;

  v_latest_seq := COALESCE(v_latest_seq, 0);
  v_latest_hash := COALESCE(v_latest_hash, repeat('0', 64));

  IF p_expected_seq <> v_latest_seq + 1 OR p_prev_hash <> v_latest_hash THEN
    RAISE EXCEPTION 'Audit sequence/hash conflict' USING ERRCODE = '23505';
  END IF;

  UPDATE public.tickets
  SET
    is_escalated = true,
    escalated_at = p_now,
    escalation_reason = v_clean_reason,
    updated_at = p_now
  WHERE id = p_ticket_id;

  INSERT INTO public.ticket_events (
    ticket_id,
    actor_id,
    event_type,
    old_value,
    new_value,
    public_note,
    created_at
  ) VALUES (
    p_ticket_id,
    p_actor_id,
    'ESCALATED',
    jsonb_build_object('is_escalated', false),
    jsonb_build_object(
      'is_escalated', true,
      'escalated_at', p_now,
      'reason', v_clean_reason
    ),
    'Tiket dieskalasi otomatis ke pengawasan Admin karena melewati batas waktu SLA.',
    p_now
  );

  INSERT INTO public.audit_logs (
    ticket_id,
    sequence_number,
    event_type,
    payload,
    actor_id,
    prev_hash,
    current_hash,
    created_at
  ) VALUES (
    p_ticket_id,
    p_expected_seq,
    'ESCALATED',
    p_audit_payload,
    p_actor_id,
    p_prev_hash,
    p_current_hash,
    p_now
  );

  RETURN QUERY SELECT 'OK'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_escalate_ticket_atomic(
  uuid, uuid, text, jsonb, text, text, bigint, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_escalate_ticket_atomic(
  uuid, uuid, text, jsonb, text, text, bigint, timestamptz
) TO service_role;
