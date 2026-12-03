-- Civitas Sprint 2 Hardening: Storage & Officer RLS, Immutability Guard, and Atomic RPCs

-- 1. Harden trigger functions search_path
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs are append-only';
END;
$$;

-- 2. REM-01: Scope Storage bucket RLS to agency-owned tickets or admin + 4 MB bucket limit
UPDATE storage.buckets
SET file_size_limit = 4194304
WHERE id = 'ticket-evidence';

DROP POLICY IF EXISTS storage_ticket_evidence_staff_select ON storage.objects;
CREATE POLICY storage_ticket_evidence_staff_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'ticket-evidence'
    AND (
      public.is_admin()
      OR (
        public.current_user_role() = 'OFFICER'
        AND EXISTS (
          SELECT 1
          FROM public.ticket_evidence te
          JOIN public.tickets t ON t.id = te.ticket_id
          WHERE te.storage_path = storage.objects.name
            AND t.agency_id = public.current_user_agency_id()
        )
      )
    )
  );

DROP POLICY IF EXISTS storage_ticket_evidence_staff_insert ON storage.objects;
CREATE POLICY storage_ticket_evidence_staff_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'ticket-evidence'
    AND (
      public.is_admin()
      OR (
        public.current_user_role() = 'OFFICER'
        AND EXISTS (
          SELECT 1
          FROM public.tickets t
          WHERE t.id::text = (storage.foldername(storage.objects.name))[1]
            AND t.agency_id = public.current_user_agency_id()
        )
      )
    )
  );

-- 3. REM-02: Tighten tickets_officer_update + column immutability guard + actor spoofing checks
DROP POLICY IF EXISTS tickets_officer_update ON public.tickets;
CREATE POLICY tickets_officer_update ON public.tickets
  FOR UPDATE TO authenticated
  USING (
    public.current_user_role() = 'OFFICER'
    AND public.current_user_agency_id() IS NOT NULL
    AND agency_id = public.current_user_agency_id()
  )
  WITH CHECK (
    public.current_user_role() = 'OFFICER'
    AND public.current_user_agency_id() IS NOT NULL
    AND agency_id = public.current_user_agency_id()
  );

CREATE OR REPLACE FUNCTION public.enforce_officer_ticket_update_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Service-role server operations have auth.uid() IS NULL; admins may override SLA/agency
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.tracking_code IS DISTINCT FROM OLD.tracking_code
      OR NEW.title IS DISTINCT FROM OLD.title
      OR NEW.description IS DISTINCT FROM OLD.description
      OR NEW.location_text IS DISTINCT FROM OLD.location_text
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
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tickets_officer_guard ON public.tickets;
CREATE TRIGGER trg_tickets_officer_guard
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.enforce_officer_ticket_update_guard();

DROP POLICY IF EXISTS ticket_events_staff_insert ON public.ticket_events;
CREATE POLICY ticket_events_staff_insert ON public.ticket_events
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_id = auth.uid()
    AND (
      public.is_admin()
      OR (
        public.current_user_role() = 'OFFICER'
        AND EXISTS (
          SELECT 1 FROM public.tickets t
          WHERE t.id = ticket_events.ticket_id
            AND t.agency_id = public.current_user_agency_id()
        )
      )
    )
  );

DROP POLICY IF EXISTS ticket_transfers_staff_insert ON public.ticket_transfers;
CREATE POLICY ticket_transfers_staff_insert ON public.ticket_transfers
  FOR INSERT TO authenticated
  WITH CHECK (
    transferred_by = auth.uid()
    AND (
      public.is_admin()
      OR (
        public.current_user_role() = 'OFFICER'
        AND from_agency_id = public.current_user_agency_id()
        AND EXISTS (
          SELECT 1 FROM public.tickets t
          WHERE t.id = ticket_transfers.ticket_id
            AND t.agency_id = public.current_user_agency_id()
        )
      )
    )
  );

DROP POLICY IF EXISTS ticket_evidence_staff_insert ON public.ticket_evidence;
CREATE POLICY ticket_evidence_staff_insert ON public.ticket_evidence
  FOR INSERT TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND (
      public.is_admin()
      OR (
        public.current_user_role() = 'OFFICER'
        AND kind = 'COMPLETION'
        AND EXISTS (
          SELECT 1 FROM public.tickets t
          WHERE t.id = ticket_evidence.ticket_id
            AND t.agency_id = public.current_user_agency_id()
        )
      )
    )
  );

-- 4. REM-03: Enforce ON DELETE RESTRICT on audit_logs.ticket_id + Atomic report creation RPC
ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_ticket_id_fkey;

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_ticket_id_fkey
  FOREIGN KEY (ticket_id) REFERENCES public.tickets(id) ON DELETE RESTRICT;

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

-- 5. REM-04: Atomic support increment RPC
CREATE OR REPLACE FUNCTION public.support_ticket_atomic(
  p_tracking_code text,
  p_fingerprint text
)
RETURNS TABLE (result_status text, support_count integer, urgency_score integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_status public.ticket_status;
  v_support integer;
  v_urgency integer;
BEGIN
  SELECT t.id, t.status, t.support_count, t.urgency_score
  INTO v_id, v_status, v_support, v_urgency
  FROM public.tickets t
  WHERE t.tracking_code = p_tracking_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text, 0, 0;
    RETURN;
  END IF;

  IF v_status IN ('COMPLETED', 'REJECTED') THEN
    RETURN QUERY SELECT 'CLOSED'::text, v_support, v_urgency;
    RETURN;
  END IF;

  INSERT INTO public.ticket_supports (ticket_id, fingerprint)
  VALUES (v_id, p_fingerprint)
  ON CONFLICT (ticket_id, fingerprint) DO NOTHING;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'ALREADY_SUPPORTED'::text, v_support, v_urgency;
    RETURN;
  END IF;

  UPDATE public.tickets
  SET support_count = tickets.support_count + 1,
      urgency_score = LEAST(100, tickets.urgency_score + 2)
  WHERE id = v_id
  RETURNING tickets.support_count, tickets.urgency_score
  INTO v_support, v_urgency;

  RETURN QUERY SELECT 'OK'::text, v_support, v_urgency;
END;
$$;

REVOKE ALL ON FUNCTION public.support_ticket_atomic(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.support_ticket_atomic(text, text) TO service_role;
