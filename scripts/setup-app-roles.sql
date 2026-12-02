-- Run once per Supabase project against a DIRECT (not pooled) connection as postgres.
-- Creates the least-privilege app DB role used for runtime *_DATABASE_URL.
-- Provide :app_role_password via your SQL client / psql variable; DO NOT commit the real password.
-- UAM project: app_role = uam_app ; VVFT project: app_role = vvft_app

-- Example (psql):
--   psql "$UAM_DIRECT_URL" -v app_role=uam_app -v app_role_password='REPLACE_WITH_GENERATED' -f scripts/setup-app-roles.sql

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = :'app_role') THEN
    EXECUTE format('CREATE ROLE %I NOLOGIN', :'app_role');
  END IF;
END$$;

-- enable login + set password (out-of-band; not stored in any migration or repo file)
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', :'app_role', :'app_role_password') \gexec

GRANT USAGE ON SCHEMA public TO :"app_role";
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO :"app_role";
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO :"app_role";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"app_role";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO :"app_role";

-- Ensure this role does NOT bypass RLS (Supabase postgres/service_role must NOT be used for runtime queries).
ALTER ROLE :"app_role" NOBYPASSRLS;
