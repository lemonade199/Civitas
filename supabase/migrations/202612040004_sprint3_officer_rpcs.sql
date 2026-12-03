-- Civitas Sprint 3: Atomic Officer Workflow RPCs with SHA-256 Audit Chaining
-- Run after 202612030001_sprint1_schema_rls.sql, 202612030002_sprint2_hardening.sql, and 202612040003_sprint2_rls_followup.sql

-- 1. Update ticket status + ticket_event + audit_log atomically
CREATE OR REPLACE FUNCTION public.officer_update_ticket_status_atomic(
  p_ticket_id uuid,
  p_actor_id uuid,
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
BEGIN
  SELECT t.status
  INTO v_old_status
  FROM public.tickets t
  WHERE t.id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text;
    RETURN;
  END IF;

  IF v_old_status IN ('COMPLETED', 'REJECTED') THEN
    RETURN QUERY SELECT 'CLOSED'::text;
    RETURN;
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
  uuid, uuid, public.ticket_status, text, text, text, jsonb, text, text, bigint, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.officer_update_ticket_status_atomic(
  uuid, uuid, public.ticket_status, text, text, text, jsonb, text, text, bigint, timestamptz
) TO service_role;

-- 2. Add public/internal note + audit_log atomically
CREATE OR REPLACE FUNCTION public.officer_add_ticket_note_atomic(
  p_ticket_id uuid,
  p_actor_id uuid,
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
BEGIN
  PERFORM 1
  FROM public.tickets t
  WHERE t.id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text;
    RETURN;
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
  uuid, uuid, text, text, jsonb, text, text, bigint, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.officer_add_ticket_note_atomic(
  uuid, uuid, text, text, jsonb, text, text, bigint, timestamptz
) TO service_role;

-- 3. Add completion evidence + ticket_event + audit_log atomically
CREATE OR REPLACE FUNCTION public.officer_add_evidence_atomic(
  p_ticket_id uuid,
  p_actor_id uuid,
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
  v_evidence_id uuid;
BEGIN
  PERFORM 1
  FROM public.tickets t
  WHERE t.id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text, NULL::uuid;
    RETURN;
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
  uuid, uuid, text, text, text, bigint, boolean, text, jsonb, text, text, bigint, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.officer_add_evidence_atomic(
  uuid, uuid, text, text, text, bigint, boolean, text, jsonb, text, text, bigint, timestamptz
) TO service_role;

-- 4. Transfer ticket between agencies without resetting SLA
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
