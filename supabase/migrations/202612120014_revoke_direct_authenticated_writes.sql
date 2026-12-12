-- Remove direct PostgREST write policies for authenticated admins and revoke
-- table-level write privileges from PUBLIC, anon, and authenticated so all
-- mutations go exclusively through server-side service_role routes/RPCs.

DROP POLICY IF EXISTS agencies_admin_all ON public.agencies;
DROP POLICY IF EXISTS agencies_admin_select ON public.agencies;
CREATE POLICY agencies_admin_select ON public.agencies
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
DROP POLICY IF EXISTS profiles_admin_select ON public.profiles;
CREATE POLICY profiles_admin_select ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- triage_rules and system_settings already have *_staff_select (covering active admins).
DROP POLICY IF EXISTS triage_rules_admin_all ON public.triage_rules;
DROP POLICY IF EXISTS system_settings_admin_all ON public.system_settings;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public
  FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLES
  FROM PUBLIC, anon, authenticated;
