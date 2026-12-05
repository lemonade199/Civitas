-- MED-05: Server-side idempotency for POST /api/reports to prevent duplicate tickets
-- and duplicate Storage uploads on network retries or concurrent submissions.

ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS idempotency_key text;

CREATE UNIQUE INDEX IF NOT EXISTS tickets_idempotency_key_unique_idx
  ON public.tickets (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

DROP FUNCTION IF EXISTS public.create_report_atomic(
  uuid, text, text, text, text, text, public.ticket_priority, integer, text,
  text[], uuid, boolean, integer, timestamptz, text, text, jsonb, text, jsonb,
  text, text, timestamptz
);

CREATE OR REPLACE FUNCTION public.create_report_atomic(
  p_ticket_id uuid,
  p_tracking_code text,
  p_title text,
  p_description text,
  p_category text,
  p_location_text text,
  p_priority public.ticket_priority,
  p_urgency_score integer,
  p_triage_reason text,
  p_matched_keywords text[],
  p_agency_id uuid,
  p_is_anonymous boolean,
  p_sla_duration_minutes integer,
  p_sla_deadline timestamptz,
  p_reporter_name text,
  p_reporter_contact text,
  p_evidence jsonb,
  p_event_public_note text,
  p_audit_payload jsonb,
  p_prev_hash text,
  p_current_hash text,
  p_created_at timestamptz,
  p_idempotency_key text DEFAULT NULL
)
RETURNS TABLE (ticket_id uuid, tracking_code text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ev jsonb;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.agencies WHERE id = p_agency_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Target agency is inactive';
  END IF;

  INSERT INTO public.tickets (
    id,
    tracking_code,
    title,
    description,
    category,
    location_text,
    priority,
    status,
    urgency_score,
    triage_reason,
    matched_keywords,
    agency_id,
    is_anonymous,
    sla_duration_minutes,
    sla_deadline,
    created_at,
    updated_at,
    idempotency_key
  ) VALUES (
    p_ticket_id,
    p_tracking_code,
    p_title,
    p_description,
    p_category,
    p_location_text,
    p_priority,
    'NEW',
    p_urgency_score,
    p_triage_reason,
    COALESCE(p_matched_keywords, '{}'),
    p_agency_id,
    p_is_anonymous,
    p_sla_duration_minutes,
    p_sla_deadline,
    p_created_at,
    p_created_at,
    NULLIF(trim(COALESCE(p_idempotency_key, '')), '')
  );

  IF NOT p_is_anonymous AND (
    NULLIF(trim(COALESCE(p_reporter_name, '')), '') IS NOT NULL
    OR NULLIF(trim(COALESCE(p_reporter_contact, '')), '') IS NOT NULL
  ) THEN
    INSERT INTO public.ticket_reporters (
      ticket_id,
      reporter_name,
      reporter_contact,
      created_at
    ) VALUES (
      p_ticket_id,
      NULLIF(trim(COALESCE(p_reporter_name, '')), ''),
      NULLIF(trim(COALESCE(p_reporter_contact, '')), ''),
      p_created_at
    );
  END IF;

  IF p_evidence IS NOT NULL AND jsonb_typeof(p_evidence) = 'array' THEN
    FOR v_ev IN SELECT * FROM jsonb_array_elements(p_evidence)
    LOOP
      INSERT INTO public.ticket_evidence (
        ticket_id,
        kind,
        is_public,
        storage_path,
        file_name,
        mime_type,
        file_size,
        uploaded_at
      ) VALUES (
        p_ticket_id,
        'REPORT',
        false,
        v_ev->>'storage_path',
        v_ev->>'file_name',
        v_ev->>'mime_type',
        (v_ev->>'file_size')::bigint,
        p_created_at
      );
    END LOOP;
  END IF;

  INSERT INTO public.ticket_events (
    ticket_id,
    actor_id,
    event_type,
    new_value,
    public_note,
    internal_note,
    created_at
  ) VALUES (
    p_ticket_id,
    NULL,
    'TICKET_CREATED',
    jsonb_build_object(
      'status', 'NEW',
      'priority', p_priority::text,
      'agency_id', p_agency_id::text
    ),
    p_event_public_note,
    NULL,
    p_created_at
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
    1,
    'TICKET_CREATED',
    p_audit_payload,
    NULL,
    p_prev_hash,
    p_current_hash,
    p_created_at
  );

  RETURN QUERY SELECT p_ticket_id, p_tracking_code;
END;
$$;

REVOKE ALL ON FUNCTION public.create_report_atomic(
  uuid, text, text, text, text, text, public.ticket_priority, integer, text,
  text[], uuid, boolean, integer, timestamptz, text, text, jsonb, text, jsonb,
  text, text, timestamptz, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_report_atomic(
  uuid, text, text, text, text, text, public.ticket_priority, integer, text,
  text[], uuid, boolean, integer, timestamptz, text, text, jsonb, text, jsonb,
  text, text, timestamptz, text
) TO service_role;
