-- Civitas Sprint 2 Re-Audit Follow-up: Storage Path Scoping & Officer SLA Guard
-- Run after 202612030001_sprint1_schema_rls.sql and 202612030002_sprint2_hardening.sql

-- 1. R2-01 (SEC-01): Prevent cross-ticket / cross-agency storage_path aliasing
CREATE UNIQUE INDEX IF NOT EXISTS ticket_evidence_storage_path_uidx
  ON public.ticket_evidence (storage_path);

ALTER TABLE public.ticket_evidence
  DROP CONSTRAINT IF EXISTS ticket_evidence_storage_path_scope_chk;

ALTER TABLE public.ticket_evidence
  ADD CONSTRAINT ticket_evidence_storage_path_scope_chk
  CHECK (
    split_part(storage_path, '/', 1) = ticket_id::text
    AND storage_path NOT LIKE '%..%'
    AND storage_path NOT LIKE '%\\%'
  );

ALTER TABLE public.ticket_evidence
  DROP CONSTRAINT IF EXISTS ticket_evidence_mime_type_chk;

ALTER TABLE public.ticket_evidence
  ADD CONSTRAINT ticket_evidence_mime_type_chk
  CHECK (
    mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
  );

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
            AND (storage.foldername(storage.objects.name))[1] = t.id::text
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
    AND split_part(storage_path, '/', 1) = ticket_id::text
    AND storage_path NOT LIKE '%..%'
    AND storage_path NOT LIKE '%\\%'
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

-- 2. R2-01 (SEC-02): Lock officer SLA completion timestamps, triage outputs, and terminal states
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
