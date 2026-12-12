-- Prevent concurrent agency deactivation races from leaving 0 active agencies
-- or stranding open tickets / active officers under an inactive agency.
-- Mirrors admin_update_profile_atomic by locking active agencies in deterministic
-- id order (FOR UPDATE) before checking invariants and applying the update.

CREATE OR REPLACE FUNCTION public.admin_update_agency_atomic(
  p_agency_id uuid,
  p_name text,
  p_set_description boolean,
  p_description text,
  p_is_active boolean
)
RETURNS TABLE (
  result_status text,
  conflict_count integer,
  agency_id uuid,
  name text,
  code text,
  description text,
  is_active boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target RECORD;
  v_updated RECORD;
  v_open_tickets integer;
  v_active_officers integer;
  v_other_active_agencies integer;
BEGIN
  -- Serialize concurrent agency deactivations in deterministic id order to avoid deadlocks.
  PERFORM 1
  FROM public.agencies
  WHERE is_active = true
  ORDER BY id
  FOR UPDATE;

  SELECT a.id, a.is_active
  INTO v_target
  FROM public.agencies a
  WHERE a.id = p_agency_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'NOT_FOUND'::text, 0, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::boolean;
    RETURN;
  END IF;

  IF v_target.is_active = true AND p_is_active = false THEN
    SELECT count(*)::integer
    INTO v_open_tickets
    FROM public.tickets
    WHERE agency_id = p_agency_id
      AND status IN ('NEW', 'ACCEPTED', 'IN_PROGRESS');

    IF v_open_tickets > 0 THEN
      RETURN QUERY SELECT 'OPEN_TICKETS'::text, v_open_tickets, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::boolean;
      RETURN;
    END IF;

    SELECT count(*)::integer
    INTO v_active_officers
    FROM public.profiles
    WHERE agency_id = p_agency_id
      AND role = 'OFFICER'
      AND is_active = true;

    IF v_active_officers > 0 THEN
      RETURN QUERY SELECT 'ACTIVE_OFFICERS'::text, v_active_officers, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::boolean;
      RETURN;
    END IF;

    SELECT count(*)::integer
    INTO v_other_active_agencies
    FROM public.agencies
    WHERE is_active = true
      AND id <> p_agency_id;

    IF v_other_active_agencies = 0 THEN
      RETURN QUERY SELECT 'LAST_ACTIVE_AGENCY'::text, 0, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::boolean;
      RETURN;
    END IF;
  END IF;

  UPDATE public.agencies a
  SET
    name = COALESCE(p_name, a.name),
    description = CASE WHEN p_set_description THEN p_description ELSE a.description END,
    is_active = COALESCE(p_is_active, a.is_active)
  WHERE a.id = p_agency_id
  RETURNING a.id, a.name, a.code, a.description, a.is_active
  INTO v_updated;

  RETURN QUERY SELECT
    'OK'::text,
    0,
    v_updated.id,
    v_updated.name,
    v_updated.code,
    v_updated.description,
    v_updated.is_active;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_agency_atomic(uuid, text, boolean, text, boolean)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_update_agency_atomic(uuid, text, boolean, text, boolean)
  TO service_role;
