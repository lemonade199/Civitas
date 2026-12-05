-- Civitas Audit Remediation Migration (DB-SEC-02, DB-SEC-06, DB-SEC-08, DB-SEC-12, DB-SEC-13)

-- 1. DB-SEC-02: Distributed rate-limiting table + atomic RPC (service_role only)
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count >= 0)
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_rate_limit_atomic(
  p_key text,
  p_limit integer,
  p_window_seconds integer DEFAULT 60
)
RETURNS TABLE (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_window interval := make_interval(secs => GREATEST(1, p_window_seconds));
  v_row public.rate_limits%ROWTYPE;
  v_retry integer;
BEGIN
  INSERT INTO public.rate_limits (key, window_start, request_count)
  VALUES (p_key, v_now, 1)
  ON CONFLICT (key) DO UPDATE
  SET
    window_start = CASE
      WHEN public.rate_limits.window_start + v_window <= v_now THEN v_now
      ELSE public.rate_limits.window_start
    END,
    request_count = CASE
      WHEN public.rate_limits.window_start + v_window <= v_now THEN 1
      ELSE public.rate_limits.request_count + 1
    END
  RETURNING * INTO v_row;

  IF v_row.request_count > GREATEST(1, p_limit) THEN
    v_retry := GREATEST(
      1,
      CEIL(EXTRACT(EPOCH FROM (v_row.window_start + v_window - v_now)))::integer
    );
    RETURN QUERY SELECT false, 0, v_retry;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    true,
    GREATEST(0, GREATEST(1, p_limit) - v_row.request_count),
    0;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit_atomic(text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit_atomic(text, integer, integer)
  TO service_role;

-- 2. DB-SEC-06: Covering & partial indexes on active Sprint 1-5 hot paths
CREATE INDEX IF NOT EXISTS idx_tickets_updated_at_desc
  ON public.tickets (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_ticket_events_first_response
  ON public.ticket_events (ticket_id, event_type, created_at);

DROP INDEX IF EXISTS public.idx_tickets_escalated_true;
CREATE INDEX IF NOT EXISTS idx_tickets_escalated_order
  ON public.tickets (escalated_at DESC NULLS LAST, sla_deadline ASC)
  WHERE is_escalated = true;

CREATE INDEX IF NOT EXISTS idx_tickets_open_created_desc
  ON public.tickets (created_at DESC)
  WHERE status IN ('NEW', 'ACCEPTED', 'IN_PROGRESS');

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at_desc
  ON public.audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id
  ON public.audit_logs (actor_id)
  WHERE actor_id IS NOT NULL;

-- 3. DB-SEC-08: Preserve explicit updated_at passed by atomic RPCs
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at THEN
    NEW.updated_at = now();
  END IF;
  RETURN NEW;
END;
$$;

-- 4. DB-SEC-12: Re-verify target agency is active inside create_report_atomic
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
  p_created_at timestamptz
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
    updated_at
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
    p_created_at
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
  text, text, timestamptz
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_report_atomic(
  uuid, text, text, text, text, text, public.ticket_priority, integer, text,
  text[], uuid, boolean, integer, timestamptz, text, text, jsonb, text, jsonb,
  text, text, timestamptz
) TO service_role;

-- 5. DB-SEC-13: Enforce ADMIN has NULL agency_id and OFFICER has non-NULL agency_id
UPDATE public.profiles SET agency_id = NULL WHERE role = 'ADMIN' AND agency_id IS NOT NULL;
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_officer_agency_chk;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_officer_agency_chk
  CHECK (
    (role = 'ADMIN' AND agency_id IS NULL)
    OR (role = 'OFFICER' AND agency_id IS NOT NULL)
  );
