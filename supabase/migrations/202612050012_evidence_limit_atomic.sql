-- AUD-02: Enforce the 10-completion-evidence cap atomically inside
-- public.officer_add_evidence_atomic under FOR UPDATE lock on public.tickets.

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
  v_completion_count integer;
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

  SELECT count(*)::integer
  INTO v_completion_count
  FROM public.ticket_evidence te
  WHERE te.ticket_id = p_ticket_id
    AND te.kind = 'COMPLETION';

  IF v_completion_count >= 10 THEN
    RETURN QUERY SELECT 'LIMIT_EXCEEDED'::text, NULL::uuid;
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
