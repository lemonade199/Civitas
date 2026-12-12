-- Return -1 instead of silently returning 0 when auth.sessions / auth.refresh_tokens
-- cannot be queried due to undefined_table or insufficient_privilege.

CREATE OR REPLACE FUNCTION public.admin_revoke_user_sessions(
  p_user_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_deleted_sessions integer := 0;
BEGIN
  BEGIN
    DELETE FROM auth.refresh_tokens
    WHERE user_id = p_user_id::text;

    DELETE FROM auth.sessions
    WHERE user_id = p_user_id;

    GET DIAGNOSTICS v_deleted_sessions = ROW_COUNT;
    RETURN v_deleted_sessions;
  EXCEPTION
    WHEN undefined_table OR insufficient_privilege THEN
      RETURN -1;
  END;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_revoke_user_sessions(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_revoke_user_sessions(uuid)
  TO service_role;
