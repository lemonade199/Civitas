-- Enforce table-level 4 MB cap on ticket_evidence.file_size and re-verify
-- active target agency atomically inside admin_update_profile_atomic.

ALTER TABLE public.ticket_evidence
  DROP CONSTRAINT IF EXISTS ticket_evidence_file_size_cap_check;

ALTER TABLE public.ticket_evidence
  ADD CONSTRAINT ticket_evidence_file_size_cap_check
  CHECK (file_size > 0 AND file_size <= 4194304);

CREATE OR REPLACE FUNCTION public.admin_update_profile_atomic(
  p_user_id uuid,
  p_full_name text,
  p_role public.user_role,
  p_agency_id uuid,
  p_is_active boolean
)
RETURNS TABLE (result_status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target RECORD;
  v_other_active_admins integer;
BEGIN
  -- Serialize concurrent admin demotions/deactivations by locking all active ADMIN rows
  -- in deterministic id order to avoid deadlocks.
  PERFORM 1
  FROM public.profiles
  WHERE role = 'ADMIN' AND is_active = true
  ORDER BY id
  FOR UPDATE;

  SELECT id, role, is_active
  INTO v_target
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text;
    RETURN;
  END IF;

  IF v_target.role = 'ADMIN'
     AND v_target.is_active = true
     AND (p_role <> 'ADMIN' OR p_is_active = false)
  THEN
    SELECT count(*)::integer
    INTO v_other_active_admins
    FROM public.profiles
    WHERE role = 'ADMIN'
      AND is_active = true
      AND id <> p_user_id;

    IF v_other_active_admins = 0 THEN
      RETURN QUERY SELECT 'LAST_ADMIN'::text;
      RETURN;
    END IF;
  END IF;

  IF p_role = 'OFFICER' AND p_is_active = true THEN
    IF p_agency_id IS NULL OR NOT EXISTS (
      SELECT 1
      FROM public.agencies a
      WHERE a.id = p_agency_id
        AND a.is_active = true
    ) THEN
      RETURN QUERY SELECT 'INACTIVE_AGENCY'::text;
      RETURN;
    END IF;
  END IF;

  UPDATE public.profiles
  SET
    full_name = COALESCE(p_full_name, full_name),
    role = p_role,
    agency_id = p_agency_id,
    is_active = p_is_active
  WHERE id = p_user_id;

  RETURN QUERY SELECT 'OK'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_profile_atomic(uuid, text, public.user_role, uuid, boolean)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_update_profile_atomic(uuid, text, public.user_role, uuid, boolean)
  TO service_role;
