-- Civitas Sprint 3 Audit Follow-up: Direct RLS Revocation, TOCTOU Locking & Audit Continuity
-- Run after 202612030001..202612040004

-- 1. S3-02: Revoke direct OFFICER write RLS policies (mutations go through audited service_role RPCs)
DROP POLICY IF EXISTS tickets_officer_update ON public.tickets;

DROP POLICY IF EXISTS ticket_events_staff_insert ON public.ticket_events;
CREATE POLICY ticket_events_staff_insert ON public.ticket_events
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_id = auth.uid()
    AND public.is_admin()
  );

DROP POLICY IF EXISTS ticket_transfers_staff_insert ON public.ticket_transfers;
CREATE POLICY ticket_transfers_staff_insert ON public.ticket_transfers
  FOR INSERT TO authenticated
  WITH CHECK (
    transferred_by = auth.uid()
    AND public.is_admin()
  );

DROP POLICY IF EXISTS ticket_evidence_staff_insert ON public.ticket_evidence;
CREATE POLICY ticket_evidence_staff_insert ON public.ticket_evidence
  FOR INSERT TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND split_part(storage_path, '/', 1) = ticket_id::text
    AND storage_path NOT LIKE '%..%'
    AND storage_path NOT LIKE '%\\%'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS storage_ticket_evidence_staff_insert ON storage.objects;
CREATE POLICY storage_ticket_evidence_staff_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'ticket-evidence'
    AND public.is_admin()
  );

-- Defense-in-depth: also lock priority and category in enforce_officer_ticket_update_guard
CREATE OR REPLACE FUNCTION public.enforce_officer_ticket_update_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.tracking_code IS DISTINCT FROM OLD.tracking_code
      OR NEW.title IS DISTINCT FROM OLD.title
      OR NEW.description IS DISTINCT FROM OLD.description
      OR NEW.category IS DISTINCT FROM OLD.category
      OR NEW.location_text IS DISTINCT FROM OLD.location_text
      OR NEW.priority IS DISTINCT FROM OLD.priority
      OR NEW.urgency_score IS DISTINCT FROM OLD.urgency_score
      OR NEW.triage_reason IS DISTINCT FROM OLD.triage_reason
      OR NEW.matched_keywords IS DISTINCT FROM OLD.matched_keywords
      OR NEW.agency_id IS DISTINCT FROM OLD.agency_id
      OR NEW.is_anonymous IS DISTINCT FROM OLD.is_anonymous
      OR NEW.sla_duration_minutes IS DISTINCT FROM OLD.sla_duration_minutes
      OR NEW.sla_deadline IS DISTINCT FROM OLD.sla_deadline
      OR NEW.is_escalated IS DISTINCT FROM OLD.is_escalated
      OR NEW.escalated_at IS DISTINCT FROM OLD.escalated_at
      OR NEW.escalation_reason IS DISTINCT FROM OLD.escalation_reason
      OR NEW.support_count IS DISTINCT FROM OLD.support_count
      OR NEW.transfer_count IS DISTINCT FROM OLD.transfer_count
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
      RAISE EXCEPTION 'Officers cannot modify protected ticket fields directly';
    END IF;

    IF OLD.status IN ('COMPLETED', 'REJECTED')
      AND NEW.status IS DISTINCT FROM OLD.status
    THEN
      RAISE EXCEPTION 'Officers cannot reopen or change terminal ticket status';
    END IF;

    IF NEW.status = 'COMPLETED' AND OLD.status IS DISTINCT FROM 'COMPLETED' THEN
      NEW.completed_at := now();
    ELSIF NEW.completed_at IS DISTINCT FROM OLD.completed_at THEN
      RAISE EXCEPTION 'Officers cannot modify completed_at directly';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 2. S3-01: Harden atomic Officer RPCs with expected status, expected agency, closed guards, and audit continuity
DROP FUNCTION IF EXISTS public.officer_update_ticket_status_atomic(
  uuid, uuid, public.ticket_status, text, text, text, jsonb, text, text, bigint, timestamptz
);

CREATE OR REPLACE FUNCTION public.officer_update_ticket_status_atomic(
  p_ticket_id uuid,
  p_actor_id uuid,
  p_expected_status public.ticket_status,
  p_expected_agency_id uuid,
  p_new_status public.ticket_status,
  p_public_note text,
  p_internal_note text,
  p_event_type text,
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
  v_old_status public.ticket_status;
  v_agency_id uuid;
  v_latest_seq bigint;
  v_latest_hash text;
BEGIN
  SELECT t.status, t.agency_id
  INTO v_old_status, v_agency_id
  FROM public.tickets t
  WHERE t.id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text;
    RETURN;
  END IF;

  IF p_expected_agency_id IS NOT NULL AND v_agency_id <> p_expected_agency_id THEN
    RETURN QUERY SELECT 'AGENCY_MISMATCH'::text;
    RETURN;
  END IF;

  IF v_old_status IN ('COMPLETED', 'REJECTED') THEN
    RETURN QUERY SELECT 'CLOSED'::text;
    RETURN;
  END IF;

  IF v_old_status <> p_expected_status THEN
    RETURN QUERY SELECT 'STATUS_CONFLICT'::text;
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
    status = p_new_status,
    completed_at = CASE
      WHEN p_new_status = 'COMPLETED' THEN p_now
      ELSE completed_at
    END,
    updated_at = p_now
  WHERE id = p_ticket_id;

  INSERT INTO public.ticket_events (
    ticket_id,
    actor_id,
    event_type,
    old_value,
    new_value,
    public_note,
    internal_note,
    created_at
  ) VALUES (
    p_ticket_id,
    p_actor_id,
    p_event_type,
    jsonb_build_object('status', v_old_status::text),
    jsonb_build_object('status', p_new_status::text),
    NULLIF(trim(COALESCE(p_public_note, '')), ''),
    NULLIF(trim(COALESCE(p_internal_note, '')), ''),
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
    p_event_type,
    p_audit_payload,
    p_actor_id,
    p_prev_hash,
    p_current_hash,
    p_now
  );

  RETURN QUERY SELECT 'OK'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.officer_update_ticket_status_atomic(
  uuid, uuid, public.ticket_status, uuid, public.ticket_status, text, text, text, jsonb, text, text, bigint, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.officer_update_ticket_status_atomic(
  uuid, uuid, public.ticket_status, uuid, public.ticket_status, text, text, text, jsonb, text, text, bigint, timestamptz
) TO service_role;

DROP FUNCTION IF EXISTS public.officer_add_ticket_note_atomic(
  uuid, uuid, text, text, jsonb, text, text, bigint, timestamptz
);

CREATE OR REPLACE FUNCTION public.officer_add_ticket_note_atomic(
  p_ticket_id uuid,
  p_actor_id uuid,
  p_expected_agency_id uuid,
  p_public_note text,
  p_internal_note text,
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
  v_agency_id uuid;
  v_latest_seq bigint;
  v_latest_hash text;
BEGIN
  SELECT t.status, t.agency_id
  INTO v_status, v_agency_id
  FROM public.tickets t
  WHERE t.id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text;
    RETURN;
  END IF;

  IF p_expected_agency_id IS NOT NULL AND v_agency_id <> p_expected_agency_id THEN
    RETURN QUERY SELECT 'AGENCY_MISMATCH'::text;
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
  SET updated_at = p_now
  WHERE id = p_ticket_id;

  INSERT INTO public.ticket_events (
    ticket_id,
    actor_id,
    event_type,
    public_note,
    internal_note,
    created_at
  ) VALUES (
    p_ticket_id,
    p_actor_id,
    'NOTE_ADDED',
    NULLIF(trim(COALESCE(p_public_note, '')), ''),
    NULLIF(trim(COALESCE(p_internal_note, '')), ''),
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
    'NOTE_ADDED',
    p_audit_payload,
    p_actor_id,
    p_prev_hash,
    p_current_hash,
    p_now
  );

  RETURN QUERY SELECT 'OK'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.officer_add_ticket_note_atomic(
  uuid, uuid, uuid, text, text, jsonb, text, text, bigint, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.officer_add_ticket_note_atomic(
  uuid, uuid, uuid, text, text, jsonb, text, text, bigint, timestamptz
) TO service_role;

DROP FUNCTION IF EXISTS public.officer_add_evidence_atomic(
  uuid, uuid, text, text, text, bigint, boolean, text, jsonb, text, text, bigint, timestamptz
);

CREATE OR REPLACE FUNCTION public.officer_add_evidence_atomic(
  p_ticket_id uuid,
  p_actor_id uuid,
  p_expected_agency_id uuid,
  p_storage_path text,
  p_file_name text,
  p_mime_type text,
  p_file_size bigint,
  p_is_public boolean,
  p_public_note text,
  p_audit_payload jsonb,
  p_prev_hash text,
  p_current_hash text,
  p_expected_seq bigint,
  p_now timestamptz
)
RETURNS TABLE (result_status text, evidence_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status public.ticket_status;
  v_agency_id uuid;
  v_evidence_id uuid;
  v_latest_seq bigint;
  v_latest_hash text;
BEGIN
  SELECT t.status, t.agency_id
  INTO v_status, v_agency_id
  FROM public.tickets t
  WHERE t.id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text, NULL::uuid;
    RETURN;
  END IF;

  IF p_expected_agency_id IS NOT NULL AND v_agency_id <> p_expected_agency_id THEN
    RETURN QUERY SELECT 'AGENCY_MISMATCH'::text, NULL::uuid;
    RETURN;
  END IF;

  IF v_status IN ('COMPLETED', 'REJECTED') THEN
    RETURN QUERY SELECT 'CLOSED'::text, NULL::uuid;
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

  INSERT INTO public.ticket_evidence (
    ticket_id,
    kind,
    is_public,
    storage_path,
    file_name,
    mime_type,
    file_size,
    uploaded_by,
    uploaded_at
  ) VALUES (
    p_ticket_id,
    'COMPLETION',
    p_is_public,
    p_storage_path,
    p_file_name,
    p_mime_type,
    p_file_size,
    p_actor_id,
    p_now
  )
  RETURNING id INTO v_evidence_id;

  UPDATE public.tickets
  SET updated_at = p_now
  WHERE id = p_ticket_id;

  INSERT INTO public.ticket_events (
    ticket_id,
    actor_id,
    event_type,
    new_value,
    public_note,
    created_at
  ) VALUES (
    p_ticket_id,
    p_actor_id,
    'EVIDENCE_ADDED',
    jsonb_build_object(
      'evidence_id', v_evidence_id::text,
      'file_name', p_file_name,
      'is_public', p_is_public
    ),
    NULLIF(trim(COALESCE(p_public_note, '')), ''),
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
    'EVIDENCE_ADDED',
    p_audit_payload,
    p_actor_id,
    p_prev_hash,
    p_current_hash,
    p_now
  );

  RETURN QUERY SELECT 'OK'::text, v_evidence_id;
END;
$$;

REVOKE ALL ON FUNCTION public.officer_add_evidence_atomic(
  uuid, uuid, uuid, text, text, text, bigint, boolean, text, jsonb, text, text, bigint, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.officer_add_evidence_atomic(
  uuid, uuid, uuid, text, text, text, bigint, boolean, text, jsonb, text, text, bigint, timestamptz
) TO service_role;

CREATE OR REPLACE FUNCTION public.officer_transfer_ticket_atomic(
  p_ticket_id uuid,
  p_actor_id uuid,
  p_from_agency_id uuid,
  p_to_agency_id uuid,
  p_reason text,
  p_public_note text,
  p_internal_note text,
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
  v_current_agency uuid;
  v_latest_seq bigint;
  v_latest_hash text;
BEGIN
  SELECT t.status, t.agency_id
  INTO v_status, v_current_agency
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

  IF v_current_agency <> p_from_agency_id THEN
    RETURN QUERY SELECT 'AGENCY_MISMATCH'::text;
    RETURN;
  END IF;

  IF p_from_agency_id = p_to_agency_id THEN
    RETURN QUERY SELECT 'SAME_AGENCY'::text;
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.agencies
    WHERE id = p_to_agency_id AND is_active = true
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
    agency_id = p_to_agency_id,
    transfer_count = transfer_count + 1,
    updated_at = p_now
  WHERE id = p_ticket_id;

  INSERT INTO public.ticket_transfers (
    ticket_id,
    from_agency_id,
    to_agency_id,
    reason,
    transferred_by,
    created_at
  ) VALUES (
    p_ticket_id,
    p_from_agency_id,
    p_to_agency_id,
    trim(p_reason),
    p_actor_id,
    p_now
  );

  INSERT INTO public.ticket_events (
    ticket_id,
    actor_id,
    event_type,
    old_value,
    new_value,
    public_note,
    internal_note,
    created_at
  ) VALUES (
    p_ticket_id,
    p_actor_id,
    'TRANSFERRED',
    jsonb_build_object('agency_id', p_from_agency_id::text),
    jsonb_build_object('agency_id', p_to_agency_id::text, 'reason', trim(p_reason)),
    NULLIF(trim(COALESCE(p_public_note, '')), ''),
    NULLIF(trim(COALESCE(p_internal_note, '')), ''),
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
    'TRANSFERRED',
    p_audit_payload,
    p_actor_id,
    p_prev_hash,
    p_current_hash,
    p_now
  );

  RETURN QUERY SELECT 'OK'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.officer_transfer_ticket_atomic(
  uuid, uuid, uuid, uuid, text, text, text, jsonb, text, text, bigint, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.officer_transfer_ticket_atomic(
  uuid, uuid, uuid, uuid, text, text, text, jsonb, text, text, bigint, timestamptz
) TO service_role;
