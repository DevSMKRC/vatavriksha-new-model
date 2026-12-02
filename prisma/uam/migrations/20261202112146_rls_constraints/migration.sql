-- =============================================================
-- UAM raw-SQL migration: extensions, app role, RLS, append-only,
-- partial unique, updated_at. PRD §4.5 §6 §21 §27. ADR-002.
-- Runs after ..._init. Not editing applied migrations.
-- =============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Dedicated least-privilege application DB role (NOLOGIN; password set out-of-band, NOT in migration).
-- Server runtime uses *_DATABASE_URL bound to this role; NOT service_role; RLS stays ON.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'uam_app') THEN
    CREATE ROLE uam_app NOLOGIN;
  END IF;
END$$;

GRANT USAGE ON SCHEMA public TO uam_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO uam_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO uam_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO uam_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO uam_app;

-- Append-only enforcement for audit tables.
CREATE OR REPLACE FUNCTION trg_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'append-only table %: % not permitted', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

-- updated_at auto-touch.
CREATE OR REPLACE FUNCTION trg_set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---- Row Level Security: enable on EVERY table; default-deny for anon/authenticated ----
-- Policy grants only to the trusted server app role; server-side authorization still applies.
-- (Granular per-user RLS policies + RLS tests are layered in later phases per docs/architecture/SECURITY_ARCHITECTURE.md.)

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE permission_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_mfa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_mfa_recovery_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_login_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE uam_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY uam_app_all ON user_profiles FOR ALL TO uam_app USING (true) WITH CHECK (true);
CREATE POLICY uam_app_all ON role_master FOR ALL TO uam_app USING (true) WITH CHECK (true);
CREATE POLICY uam_app_all ON permission_master FOR ALL TO uam_app USING (true) WITH CHECK (true);
CREATE POLICY uam_app_all ON role_permissions FOR ALL TO uam_app USING (true) WITH CHECK (true);
CREATE POLICY uam_app_all ON user_role_assignments FOR ALL TO uam_app USING (true) WITH CHECK (true);
CREATE POLICY uam_app_all ON user_sessions FOR ALL TO uam_app USING (true) WITH CHECK (true);
CREATE POLICY uam_app_all ON user_mfa_settings FOR ALL TO uam_app USING (true) WITH CHECK (true);
CREATE POLICY uam_app_all ON user_mfa_recovery_codes FOR ALL TO uam_app USING (true) WITH CHECK (true);
CREATE POLICY uam_app_all ON user_login_history FOR ALL TO uam_app USING (true) WITH CHECK (true);
CREATE POLICY uam_app_all ON password_reset_audit FOR ALL TO uam_app USING (true) WITH CHECK (true);
CREATE POLICY uam_app_all ON user_notification_preferences FOR ALL TO uam_app USING (true) WITH CHECK (true);

-- Audit tables: append-only. Allow INSERT/SELECT; no UPDATE/DELETE for app role.
CREATE POLICY uam_append_insert ON security_audit_logs FOR INSERT TO uam_app WITH CHECK (true);
CREATE POLICY uam_append_select ON security_audit_logs FOR SELECT TO uam_app USING (true);
CREATE POLICY uam_append_insert ON uam_audit_logs FOR INSERT TO uam_app WITH CHECK (true);
CREATE POLICY uam_append_select ON uam_audit_logs FOR SELECT TO uam_app USING (true);

CREATE TRIGGER trg_uam_audit_append_only BEFORE UPDATE OR DELETE ON uam_audit_logs EXECUTE FUNCTION trg_append_only();
CREATE TRIGGER trg_security_audit_append_only BEFORE UPDATE OR DELETE ON security_audit_logs EXECUTE FUNCTION trg_append_only();

-- ---- partial unique ----
CREATE UNIQUE INDEX uq_active_role ON user_role_assignments (user_uuid, role_id) WHERE is_active;

-- ---- updated_at triggers ----
CREATE TRIGGER trg_user_profiles_updated BEFORE UPDATE ON user_profiles FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER trg_user_mfa_settings_updated BEFORE UPDATE ON user_mfa_settings FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER trg_notif_prefs_updated BEFORE UPDATE ON user_notification_preferences FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ---- case-insensitive uniqueness for username + email ----
CREATE UNIQUE INDEX uq_user_profiles_username_lower ON user_profiles (lower(username));
CREATE UNIQUE INDEX uq_user_profiles_email_lower ON user_profiles (lower(email));

-- ---- RBAC seeds (roles + baseline permissions; admin roles NOT self-assignable via app) ----
INSERT INTO role_master (role_code, role_name, description, is_system) VALUES
  ('SUPER_ADMIN','Super Admin','Highest-level administrative authority', true),
  ('ADMIN','Admin','Administrative; cannot create/promote Super Admin', true),
  ('SUPPORT','Support','Support; cannot approve/merge/delete canonical/change roles/security', true),
  ('USER','User','Standard registered user; default role', true)
ON CONFLICT (role_code) DO NOTHING;
