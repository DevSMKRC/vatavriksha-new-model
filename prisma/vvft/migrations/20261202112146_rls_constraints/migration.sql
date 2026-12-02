-- =============================================================
-- VVFT raw-SQL migration: extensions, app role, RLS, append-only,
-- symmetric no-dup, partial unique, CHECK, updated_at. PRD §16 §17 §21 §27. ADR-002.
-- Runs after ..._init. Not editing applied migrations.
-- =============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'vvft_app') THEN
    CREATE ROLE vvft_app NOLOGIN;
  END IF;
END$$;

GRANT USAGE ON SCHEMA public TO vvft_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO vvft_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO vvft_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO vvft_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO vvft_app;

CREATE OR REPLACE FUNCTION trg_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'append-only table %: % not permitted', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION trg_set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---- Row Level Security on EVERY table; default-deny; policy only to trusted app role ----
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END$$;

-- App-role policy for non-audit tables.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    AND tablename <> '_prisma_migrations'
    AND tablename NOT IN ('vvft_audit_logs','message_audit_logs','identity_merge_audit')
  LOOP
    EXECUTE format('CREATE POLICY vvft_app_all ON %I FOR ALL TO vvft_app USING (true) WITH CHECK (true)', t);
  END LOOP;
END$$;

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = '_prisma_migrations') THEN
    REVOKE ALL ON _prisma_migrations FROM vvft_app;
  END IF;
END$$;

-- Append-only audit + merge tables: INSERT + SELECT only; no UPDATE/DELETE.
CREATE POLICY vvft_append_insert ON vvft_audit_logs FOR INSERT TO vvft_app WITH CHECK (true);
CREATE POLICY vvft_append_select ON vvft_audit_logs FOR SELECT TO vvft_app USING (true);
CREATE POLICY msg_append_insert ON message_audit_logs FOR INSERT TO vvft_app WITH CHECK (true);
CREATE POLICY msg_append_select ON message_audit_logs FOR SELECT TO vvft_app USING (true);
CREATE POLICY merge_append_insert ON identity_merge_audit FOR INSERT TO vvft_app WITH CHECK (true);
CREATE POLICY merge_append_select ON identity_merge_audit FOR SELECT TO vvft_app USING (true);

CREATE TRIGGER trg_vvft_audit_append_only BEFORE UPDATE OR DELETE ON vvft_audit_logs EXECUTE FUNCTION trg_append_only();
CREATE TRIGGER trg_msg_audit_append_only BEFORE UPDATE OR DELETE ON message_audit_logs EXECUTE FUNCTION trg_append_only();
CREATE TRIGGER trg_merge_audit_append_only BEFORE UPDATE OR DELETE ON identity_merge_audit EXECUTE FUNCTION trg_append_only();

-- ---- CHECK constraints ----
ALTER TABLE relationship_registry ADD CONSTRAINT ck_relationship_not_self CHECK (from_person_id <> to_person_id);
ALTER TABLE identity_resolution ADD CONSTRAINT ck_identity_not_self CHECK (source_person_id <> candidate_person_id);
ALTER TABLE submission_review ADD CONSTRAINT ck_reject_reason CHECK (decision <> 'REJECT' OR (reason IS NOT NULL AND length(btrim(reason)) > 0));
ALTER TABLE user_block_registry ADD CONSTRAINT ck_block_not_self CHECK (blocker_user_uuid <> blocked_user_uuid);
ALTER TABLE message_request ADD CONSTRAINT ck_msgreq_not_self CHECK (sender_user_uuid <> recipient_user_uuid);

-- No BIOLOGICAL spouse category (PRD §17.2).
ALTER TABLE relationship_registry ADD CONSTRAINT ck_no_biological_spouse CHECK (
  NOT (relationship_type = 'SPOUSE_OF' AND relationship_category = 'BIOLOGICAL')
);

-- ---- symmetric canonical ordering + no reverse duplicate (SPOUSE_OF, SIBLING_OF) ----
CREATE UNIQUE INDEX uq_symmetric_relationship ON relationship_registry (
  LEAST(from_person_id, to_person_id),
  GREATEST(from_person_id, to_person_id),
  relationship_type
) WHERE relationship_type IN ('SPOUSE_OF','SIBLING_OF');

-- Enforce canonical pair ordering for symmetric types at insert/update.
CREATE OR REPLACE FUNCTION trg_symmetric_ordering() RETURNS trigger AS $$
DECLARE tmp bigint;
BEGIN
  IF NEW.relationship_type IN ('SPOUSE_OF','SIBLING_OF') AND NEW.from_person_id > NEW.to_person_id THEN
    tmp := NEW.from_person_id;
    NEW.from_person_id := NEW.to_person_id;
    NEW.to_person_id := tmp;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_relationship_symmetric_ordering BEFORE INSERT OR UPDATE ON relationship_registry EXECUTE FUNCTION trg_symmetric_ordering();

-- ---- one primary name per person ----
CREATE UNIQUE INDEX uq_primary_name ON person_name_registry (person_id) WHERE is_primary;

-- ---- identity resolution unordered unique pair ----
CREATE UNIQUE INDEX uq_identity_resolution_unordered ON identity_resolution (
  LEAST(source_person_id, candidate_person_id),
  GREATEST(source_person_id, candidate_person_id)
);

-- ---- updated_at triggers ----
CREATE TRIGGER trg_person_master_updated BEFORE UPDATE ON person_master FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER trg_person_profile_updated BEFORE UPDATE ON person_profile FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER trg_relationship_updated BEFORE UPDATE ON relationship_registry FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER trg_family_group_updated BEFORE UPDATE ON family_group FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER trg_user_submission_updated BEFORE UPDATE ON user_submission FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER trg_masterdata_value_updated BEFORE UPDATE ON masterdata_value FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER trg_message_conversation_updated BEFORE UPDATE ON message_conversation FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ---- DB-side UUID defaults (PRD §17.1; also app-generated) ----
ALTER TABLE person_master ALTER COLUMN person_uuid SET DEFAULT gen_random_uuid();

-- ---- master data seeds ----
INSERT INTO masterdata_category (code, name, description, is_configurable) VALUES
  ('GOTHRA','Gothra','Gothra master data', true),
  ('PRAVARA','Pravara','Pravara master data', true),
  ('COMMUNITY','Community','Community master data', true),
  ('SUB_COMMUNITY','Sub-community','Sub-community master data', true),
  ('FAMILY_NAME','Family name','Family name master data', true),
  ('LINEAGE','Lineage','Lineage master data', true),
  ('FAMILY_DEITY','Family deity / tradition','Family deity / tradition', true),
  ('ANCESTRAL_VILLAGE','Ancestral village','Ancestral village', true)
ON CONFLICT (code) DO NOTHING;
