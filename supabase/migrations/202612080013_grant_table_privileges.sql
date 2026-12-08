-- Grant explicit least-privilege Data API / Postgres table privileges
-- for service_role and authenticated (anon keeps zero direct table grants).

GRANT USAGE ON SCHEMA public TO service_role, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO service_role;

-- Authenticated staff only need SELECT on profiles and agencies (enforced by RLS)
-- for session/role resolution in middleware.ts, session.ts, and login/actions.ts.
GRANT SELECT ON public.profiles, public.agencies TO authenticated;
