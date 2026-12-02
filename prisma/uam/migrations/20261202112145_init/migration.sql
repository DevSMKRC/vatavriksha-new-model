-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED', 'LOCKED');

-- CreateEnum
CREATE TYPE "PlatformRoleCode" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'SUPPORT', 'USER');

-- CreateEnum
CREATE TYPE "LoginMethod" AS ENUM ('PASSWORD', 'USERNAME_PASSWORD', 'EMAIL_PASSWORD', 'GOOGLE_OAUTH', 'TOTP', 'RECOVERY_CODE');

-- CreateEnum
CREATE TYPE "LoginResult" AS ENUM ('SUCCESS', 'FAILURE');

-- CreateEnum
CREATE TYPE "MfaType" AS ENUM ('TOTP');

-- CreateEnum
CREATE TYPE "AuditResultStatus" AS ENUM ('SUCCESS', 'FAILURE', 'DENIED');

-- CreateTable
CREATE TABLE "user_profiles" (
    "user_uuid" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "mobile_number" TEXT,
    "account_status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "terms_accepted_at" TIMESTAMP(3),
    "privacy_consent_at" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "profile_data" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("user_uuid")
);

-- CreateTable
CREATE TABLE "role_master" (
    "role_id" BIGSERIAL NOT NULL,
    "role_code" TEXT NOT NULL,
    "role_name" TEXT NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_master_pkey" PRIMARY KEY ("role_id")
);

-- CreateTable
CREATE TABLE "permission_master" (
    "permission_id" BIGSERIAL NOT NULL,
    "permission_code" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permission_master_pkey" PRIMARY KEY ("permission_id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_permission_id" BIGSERIAL NOT NULL,
    "role_id" BIGINT NOT NULL,
    "permission_id" BIGINT NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_permission_id")
);

-- CreateTable
CREATE TABLE "user_role_assignments" (
    "assignment_id" BIGSERIAL NOT NULL,
    "user_uuid" UUID NOT NULL,
    "role_id" BIGINT NOT NULL,
    "assigned_by_user_uuid" UUID,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "user_role_assignments_pkey" PRIMARY KEY ("assignment_id")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "session_id" BIGSERIAL NOT NULL,
    "user_uuid" UUID NOT NULL,
    "session_token_hash" TEXT NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "revoked_reason" TEXT,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("session_id")
);

-- CreateTable
CREATE TABLE "user_mfa_settings" (
    "setting_id" BIGSERIAL NOT NULL,
    "user_uuid" UUID NOT NULL,
    "mfa_type" "MfaType" NOT NULL DEFAULT 'TOTP',
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "enrolled_at" TIMESTAMP(3),
    "disabled_at" TIMESTAMP(3),
    "last_verified_at" TIMESTAMP(3),
    "supabase_factor_id" TEXT,
    "mfa_factor_reference" TEXT,
    "secret_encrypted" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_mfa_settings_pkey" PRIMARY KEY ("setting_id")
);

-- CreateTable
CREATE TABLE "user_mfa_recovery_codes" (
    "recovery_id" BIGSERIAL NOT NULL,
    "user_uuid" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "used_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "user_mfa_recovery_codes_pkey" PRIMARY KEY ("recovery_id")
);

-- CreateTable
CREATE TABLE "user_login_history" (
    "login_id" BIGSERIAL NOT NULL,
    "user_uuid" UUID,
    "attempted_identifier" TEXT,
    "login_method" "LoginMethod" NOT NULL,
    "result" "LoginResult" NOT NULL,
    "failure_reason" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_login_history_pkey" PRIMARY KEY ("login_id")
);

-- CreateTable
CREATE TABLE "password_reset_audit" (
    "password_reset_audit_id" BIGSERIAL NOT NULL,
    "user_uuid" UUID,
    "email_hash" TEXT,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "result_status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "ip_address" TEXT,
    "request_id" TEXT,

    CONSTRAINT "password_reset_audit_pkey" PRIMARY KEY ("password_reset_audit_id")
);

-- CreateTable
CREATE TABLE "security_audit_logs" (
    "audit_id" BIGSERIAL NOT NULL,
    "actor_user_uuid" UUID,
    "event_type" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'INFO',
    "description" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "request_id" TEXT,
    "source_ip" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_audit_logs_pkey" PRIMARY KEY ("audit_id")
);

-- CreateTable
CREATE TABLE "uam_audit_logs" (
    "audit_id" BIGSERIAL NOT NULL,
    "actor_user_uuid" UUID,
    "actor_role" TEXT,
    "action" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_uuid" UUID,
    "old_values" JSONB,
    "new_values" JSONB,
    "request_id" TEXT,
    "source_ip" TEXT,
    "user_agent" TEXT,
    "reason" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "result_status" "AuditResultStatus" NOT NULL DEFAULT 'SUCCESS',

    CONSTRAINT "uam_audit_logs_pkey" PRIMARY KEY ("audit_id")
);

-- CreateTable
CREATE TABLE "user_notification_preferences" (
    "preference_id" BIGSERIAL NOT NULL,
    "user_uuid" UUID NOT NULL,
    "family_discoveries" BOOLEAN NOT NULL DEFAULT true,
    "submission_updates" BOOLEAN NOT NULL DEFAULT true,
    "family_activity" BOOLEAN NOT NULL DEFAULT true,
    "new_messages" BOOLEAN NOT NULL DEFAULT true,
    "email_family_discoveries" BOOLEAN NOT NULL DEFAULT false,
    "email_submission_updates" BOOLEAN NOT NULL DEFAULT true,
    "email_family_activity" BOOLEAN NOT NULL DEFAULT false,
    "email_new_messages" BOOLEAN NOT NULL DEFAULT true,
    "email_security" BOOLEAN NOT NULL DEFAULT true,
    "preferences" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_notification_preferences_pkey" PRIMARY KEY ("preference_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_user_profiles_username" ON "user_profiles"("username");

-- CreateIndex
CREATE UNIQUE INDEX "uq_user_profiles_email" ON "user_profiles"("email");

-- CreateIndex
CREATE UNIQUE INDEX "uq_role_master_code" ON "role_master"("role_code");

-- CreateIndex
CREATE UNIQUE INDEX "uq_permission_master_code" ON "permission_master"("permission_code");

-- CreateIndex
CREATE UNIQUE INDEX "uq_role_permissions" ON "role_permissions"("role_id", "permission_id");

-- CreateIndex
CREATE INDEX "user_role_assignments_user_uuid_idx" ON "user_role_assignments"("user_uuid");

-- CreateIndex
CREATE INDEX "user_role_assignments_role_id_idx" ON "user_role_assignments"("role_id");

-- CreateIndex
CREATE INDEX "user_sessions_user_uuid_idx" ON "user_sessions"("user_uuid");

-- CreateIndex
CREATE INDEX "user_sessions_expires_at_idx" ON "user_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_user_mfa_user" ON "user_mfa_settings"("user_uuid");

-- CreateIndex
CREATE UNIQUE INDEX "uq_mfa_recovery_code_hash" ON "user_mfa_recovery_codes"("code_hash");

-- CreateIndex
CREATE INDEX "user_mfa_recovery_codes_user_uuid_idx" ON "user_mfa_recovery_codes"("user_uuid");

-- CreateIndex
CREATE INDEX "user_login_history_user_uuid_idx" ON "user_login_history"("user_uuid");

-- CreateIndex
CREATE INDEX "user_login_history_created_at_idx" ON "user_login_history"("created_at");

-- CreateIndex
CREATE INDEX "password_reset_audit_user_uuid_idx" ON "password_reset_audit"("user_uuid");

-- CreateIndex
CREATE INDEX "password_reset_audit_requested_at_idx" ON "password_reset_audit"("requested_at");

-- CreateIndex
CREATE INDEX "security_audit_logs_event_type_idx" ON "security_audit_logs"("event_type");

-- CreateIndex
CREATE INDEX "security_audit_logs_actor_user_uuid_idx" ON "security_audit_logs"("actor_user_uuid");

-- CreateIndex
CREATE INDEX "security_audit_logs_created_at_idx" ON "security_audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "uam_audit_logs_actor_user_uuid_idx" ON "uam_audit_logs"("actor_user_uuid");

-- CreateIndex
CREATE INDEX "uam_audit_logs_entity_type_entity_uuid_idx" ON "uam_audit_logs"("entity_type", "entity_uuid");

-- CreateIndex
CREATE INDEX "uam_audit_logs_timestamp_idx" ON "uam_audit_logs"("timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "uq_notif_prefs_user" ON "user_notification_preferences"("user_uuid");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "role_master"("role_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permission_master"("permission_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_user_uuid_fkey" FOREIGN KEY ("user_uuid") REFERENCES "user_profiles"("user_uuid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_role_assignments" ADD CONSTRAINT "user_role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "role_master"("role_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_user_uuid_fkey" FOREIGN KEY ("user_uuid") REFERENCES "user_profiles"("user_uuid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_mfa_settings" ADD CONSTRAINT "user_mfa_settings_user_uuid_fkey" FOREIGN KEY ("user_uuid") REFERENCES "user_profiles"("user_uuid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_mfa_recovery_codes" ADD CONSTRAINT "user_mfa_recovery_codes_user_uuid_fkey" FOREIGN KEY ("user_uuid") REFERENCES "user_profiles"("user_uuid") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_login_history" ADD CONSTRAINT "user_login_history_user_uuid_fkey" FOREIGN KEY ("user_uuid") REFERENCES "user_profiles"("user_uuid") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_notification_preferences" ADD CONSTRAINT "user_notification_preferences_user_uuid_fkey" FOREIGN KEY ("user_uuid") REFERENCES "user_profiles"("user_uuid") ON DELETE CASCADE ON UPDATE CASCADE;
