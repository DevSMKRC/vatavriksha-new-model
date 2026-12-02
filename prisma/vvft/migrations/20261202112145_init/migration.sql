-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RecordStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'MERGED', 'DELETED');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'DISPUTED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'NEEDS_CORRECTION', 'RESUBMITTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "SubmissionSource" AS ENUM ('MANUAL', 'AI_EXTRACTION', 'IMPORT', 'ADMIN');

-- CreateEnum
CREATE TYPE "ReviewDecision" AS ENUM ('APPROVE', 'REJECT', 'NEEDS_CORRECTION');

-- CreateEnum
CREATE TYPE "CommentVisibility" AS ENUM ('INTERNAL', 'CONTRIBUTOR');

-- CreateEnum
CREATE TYPE "MasterDataProposalStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'MAPPED_TO_EXISTING');

-- CreateEnum
CREATE TYPE "EvidenceSourceType" AS ENUM ('FAMILY_DOCUMENT', 'PHOTOGRAPH', 'ORAL_TESTIMONY', 'PUBLIC_RECORD', 'HISTORICAL_DOCUMENT', 'ARCHIVAL_REFERENCE', 'OTHER');

-- CreateEnum
CREATE TYPE "ImportJobType" AS ENUM ('USER_IMPORT', 'ADMIN_BULK');

-- CreateEnum
CREATE TYPE "ImportMode" AS ENUM ('VALIDATION_ONLY', 'PENDING_SUBMISSIONS', 'APPROVED_DIRECT');

-- CreateEnum
CREATE TYPE "ImportJobStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ImportRowStatus" AS ENUM ('PENDING', 'VALIDATED', 'INVALID', 'IMPORTED', 'SKIPPED', 'DUPLICATE');

-- CreateEnum
CREATE TYPE "NotificationCategory" AS ENUM ('FAMILY_DISCOVERY', 'SUBMISSION', 'FAMILY_ACTIVITY', 'MESSAGING', 'SECURITY');

-- CreateEnum
CREATE TYPE "InformationStatus" AS ENUM ('VERIFIED', 'PENDING_APPROVAL', 'POSSIBLE_MATCH', 'AI_SUGGESTION');

-- CreateEnum
CREATE TYPE "DeliveryChannel" AS ENUM ('IN_APP', 'EMAIL', 'PUSH', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'FAILED', 'RETRYING');

-- CreateEnum
CREATE TYPE "EventProcessingStatus" AS ENUM ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED');

-- CreateEnum
CREATE TYPE "MessageRequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "AuditResultStatus" AS ENUM ('SUCCESS', 'FAILURE', 'DENIED');

-- CreateEnum
CREATE TYPE "RelationshipType" AS ENUM ('PARENT_OF', 'FATHER_OF', 'MOTHER_OF', 'ADOPTIVE_PARENT_OF', 'STEP_PARENT_OF', 'GUARDIAN_OF', 'SPOUSE_OF', 'SIBLING_OF');

-- CreateEnum
CREATE TYPE "RelationshipCategory" AS ENUM ('FULL_SIBLING', 'HALF_SIBLING', 'STEP_SIBLING', 'ADOPTIVE_SIBLING', 'LEGAL_MARRIAGE', 'DOMESTIC_PARTNERSHIP', 'PARTNERSHIP', 'BIOLOGICAL', 'ADOPTIVE', 'STEP', 'FOSTER', 'GUARDIAN', 'OTHER', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SpouseStatus" AS ENUM ('CURRENT', 'ENDED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "EndReason" AS ENUM ('DIVORCED', 'WIDOWED', 'ANNULLED', 'SEPARATED', 'OTHER', 'UNKNOWN');

-- CreateTable
CREATE TABLE "person_master" (
    "person_id" BIGSERIAL NOT NULL,
    "person_uuid" UUID NOT NULL,
    "record_status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "merged_into_person_id" BIGINT,
    "created_by_user_uuid" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "person_master_pkey" PRIMARY KEY ("person_id")
);

-- CreateTable
CREATE TABLE "person_profile" (
    "person_id" BIGINT NOT NULL,
    "display_name" TEXT,
    "gender_code" TEXT,
    "date_of_birth" DATE,
    "dob_precision" TEXT,
    "date_of_death" DATE,
    "dod_precision" TEXT,
    "birth_location_id" BIGINT,
    "death_location_id" BIGINT,
    "email" TEXT,
    "phone" TEXT,
    "profile_data" JSONB NOT NULL DEFAULT '{}',
    "schema_version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "person_profile_pkey" PRIMARY KEY ("person_id")
);

-- CreateTable
CREATE TABLE "person_name_registry" (
    "name_id" BIGSERIAL NOT NULL,
    "person_id" BIGINT NOT NULL,
    "original_name" TEXT NOT NULL,
    "normalized_name" TEXT,
    "given_name" TEXT,
    "middle_name" TEXT,
    "family_name" TEXT,
    "language_code" TEXT,
    "script_code" TEXT,
    "phonetic_code" TEXT,
    "name_type" TEXT,
    "naming_convention" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "evidence_id" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "person_name_registry_pkey" PRIMARY KEY ("name_id")
);

-- CreateTable
CREATE TABLE "person_attribute_claim" (
    "claim_id" BIGSERIAL NOT NULL,
    "person_id" BIGINT NOT NULL,
    "attribute_key" TEXT NOT NULL,
    "original_value" TEXT NOT NULL,
    "normalized_value" TEXT,
    "value_language_code" TEXT,
    "asserted_by_user_uuid" UUID,
    "source_submission_id" BIGINT,
    "evidence_id" BIGINT,
    "confidence_score" DOUBLE PRECISION,
    "claim_status" TEXT NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "person_attribute_claim_pkey" PRIMARY KEY ("claim_id")
);

-- CreateTable
CREATE TABLE "relationship_registry" (
    "relationship_id" BIGSERIAL NOT NULL,
    "relationship_uuid" UUID NOT NULL,
    "from_person_id" BIGINT NOT NULL,
    "to_person_id" BIGINT NOT NULL,
    "relationship_type" "RelationshipType" NOT NULL,
    "relationship_category" "RelationshipCategory" NOT NULL DEFAULT 'UNKNOWN',
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "confidence_score" DOUBLE PRECISION,
    "is_user_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "valid_from" DATE,
    "valid_to" DATE,
    "relationship_details" JSONB NOT NULL DEFAULT '{}',
    "created_by_user_uuid" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "relationship_registry_pkey" PRIMARY KEY ("relationship_id")
);

-- CreateTable
CREATE TABLE "relationship_assertion" (
    "assertion_id" BIGSERIAL NOT NULL,
    "subject_person_id" BIGINT NOT NULL,
    "object_person_id" BIGINT,
    "relationship_type" TEXT NOT NULL,
    "relationship_category" TEXT,
    "asserted_by_user_uuid" UUID,
    "source_submission_id" BIGINT,
    "assertion_details" JSONB NOT NULL DEFAULT '{}',
    "evidence_id" BIGINT,
    "confidence_score" DOUBLE PRECISION,
    "review_status" TEXT NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "relationship_assertion_pkey" PRIMARY KEY ("assertion_id")
);

-- CreateTable
CREATE TABLE "relationship_evidence" (
    "relationship_evidence_id" BIGSERIAL NOT NULL,
    "relationship_id" BIGINT,
    "assertion_id" BIGINT,
    "evidence_id" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "relationship_evidence_pkey" PRIMARY KEY ("relationship_evidence_id")
);

-- CreateTable
CREATE TABLE "identity_resolution" (
    "resolution_id" BIGSERIAL NOT NULL,
    "source_person_id" BIGINT NOT NULL,
    "candidate_person_id" BIGINT NOT NULL,
    "match_score" DOUBLE PRECISION NOT NULL,
    "matching_method" TEXT NOT NULL,
    "matching_features" JSONB NOT NULL DEFAULT '{}',
    "model_version" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewer_user_uuid" UUID,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "identity_resolution_pkey" PRIMARY KEY ("resolution_id")
);

-- CreateTable
CREATE TABLE "identity_merge_audit" (
    "merge_id" BIGSERIAL NOT NULL,
    "source_person_id" BIGINT NOT NULL,
    "target_person_id" BIGINT NOT NULL,
    "merged_by_user_uuid" UUID NOT NULL,
    "review_reference" TEXT,
    "match_score" DOUBLE PRECISION,
    "details" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "identity_merge_audit_pkey" PRIMARY KEY ("merge_id")
);

-- CreateTable
CREATE TABLE "family_group" (
    "family_group_id" BIGSERIAL NOT NULL,
    "family_group_uuid" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_by_user_uuid" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "family_group_pkey" PRIMARY KEY ("family_group_id")
);

-- CreateTable
CREATE TABLE "family_group_member" (
    "member_id" BIGSERIAL NOT NULL,
    "family_group_id" BIGINT NOT NULL,
    "user_uuid" UUID,
    "person_id" BIGINT,
    "membership_role" TEXT NOT NULL DEFAULT 'VIEWER',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMP(3),

    CONSTRAINT "family_group_member_pkey" PRIMARY KEY ("member_id")
);

-- CreateTable
CREATE TABLE "family_group_invitation" (
    "invitation_id" BIGSERIAL NOT NULL,
    "family_group_id" BIGINT NOT NULL,
    "invited_user_uuid" UUID,
    "invited_email" TEXT,
    "invited_by_user_uuid" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responded_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),

    CONSTRAINT "family_group_invitation_pkey" PRIMARY KEY ("invitation_id")
);

-- CreateTable
CREATE TABLE "user_submission" (
    "submission_id" BIGSERIAL NOT NULL,
    "submission_uuid" UUID NOT NULL,
    "submitter_user_uuid" UUID NOT NULL,
    "family_group_id" BIGINT,
    "submission_type" TEXT NOT NULL,
    "submission_status" "SubmissionStatus" NOT NULL DEFAULT 'DRAFT',
    "person_id" BIGINT,
    "original_payload" JSONB NOT NULL DEFAULT '{}',
    "original_paragraph" TEXT,
    "proposed_changes" JSONB NOT NULL DEFAULT '{}',
    "source" "SubmissionSource" NOT NULL DEFAULT 'MANUAL',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submitted_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_submission_pkey" PRIMARY KEY ("submission_id")
);

-- CreateTable
CREATE TABLE "submission_change_set" (
    "change_id" BIGSERIAL NOT NULL,
    "submission_id" BIGINT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_uuid" UUID,
    "field_name" TEXT NOT NULL,
    "old_value" JSONB,
    "new_value" JSONB,
    "applied_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_change_set_pkey" PRIMARY KEY ("change_id")
);

-- CreateTable
CREATE TABLE "submission_review" (
    "review_id" BIGSERIAL NOT NULL,
    "submission_id" BIGINT NOT NULL,
    "reviewer_user_uuid" UUID NOT NULL,
    "decision" "ReviewDecision" NOT NULL,
    "reason" TEXT,
    "internal_comment" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_review_pkey" PRIMARY KEY ("review_id")
);

-- CreateTable
CREATE TABLE "submission_comment" (
    "comment_id" BIGSERIAL NOT NULL,
    "submission_id" BIGINT NOT NULL,
    "author_user_uuid" UUID NOT NULL,
    "visibility" "CommentVisibility" NOT NULL DEFAULT 'INTERNAL',
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_comment_pkey" PRIMARY KEY ("comment_id")
);

-- CreateTable
CREATE TABLE "submission_status_history" (
    "history_id" BIGSERIAL NOT NULL,
    "submission_id" BIGINT NOT NULL,
    "from_status" "SubmissionStatus",
    "to_status" "SubmissionStatus" NOT NULL,
    "changed_by_user_uuid" UUID NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_status_history_pkey" PRIMARY KEY ("history_id")
);

-- CreateTable
CREATE TABLE "masterdata_category" (
    "category_id" BIGSERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_configurable" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "masterdata_category_pkey" PRIMARY KEY ("category_id")
);

-- CreateTable
CREATE TABLE "masterdata_value" (
    "value_id" BIGSERIAL NOT NULL,
    "category_id" BIGINT NOT NULL,
    "code" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "normalized_name" TEXT,
    "alternate_spellings" JSONB NOT NULL DEFAULT '[]',
    "language_code" TEXT,
    "description" TEXT,
    "associated_community_value_id" BIGINT,
    "source_notes" TEXT,
    "proposal_status" "MasterDataProposalStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "proposed_by_user_uuid" UUID,
    "reviewed_by_user_uuid" UUID,
    "mapped_to_value_id" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "masterdata_value_pkey" PRIMARY KEY ("value_id")
);

-- CreateTable
CREATE TABLE "person_masterdata_mapping" (
    "mapping_id" BIGSERIAL NOT NULL,
    "person_id" BIGINT NOT NULL,
    "value_id" BIGINT NOT NULL,
    "attribute" TEXT,
    "original_value" TEXT,
    "source" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "person_masterdata_mapping_pkey" PRIMARY KEY ("mapping_id")
);

-- CreateTable
CREATE TABLE "location_master" (
    "location_id" BIGSERIAL NOT NULL,
    "location_uuid" UUID NOT NULL,
    "parent_location_id" BIGINT,
    "location_type" TEXT,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT,
    "language_code" TEXT,
    "code" TEXT,
    "country_code" TEXT,
    "administrative_level" TEXT,
    "is_canonical" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "location_master_pkey" PRIMARY KEY ("location_id")
);

-- CreateTable
CREATE TABLE "evidence_registry" (
    "evidence_id" BIGSERIAL NOT NULL,
    "evidence_uuid" UUID NOT NULL,
    "source_type" "EvidenceSourceType" NOT NULL,
    "description" TEXT,
    "storage_key" TEXT,
    "bucket_name" TEXT,
    "language_code" TEXT,
    "contributor_user_uuid" UUID,
    "source_date" DATE,
    "confidence_score" DOUBLE PRECISION,
    "review_status" TEXT NOT NULL DEFAULT 'PENDING',
    "associated_entity_type" TEXT,
    "associated_entity_uuid" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_registry_pkey" PRIMARY KEY ("evidence_id")
);

-- CreateTable
CREATE TABLE "import_job" (
    "import_job_id" BIGSERIAL NOT NULL,
    "import_uuid" UUID NOT NULL,
    "requested_by_user_uuid" UUID NOT NULL,
    "job_type" "ImportJobType" NOT NULL DEFAULT 'USER_IMPORT',
    "mode" "ImportMode" NOT NULL DEFAULT 'PENDING_SUBMISSIONS',
    "status" "ImportJobStatus" NOT NULL DEFAULT 'PENDING',
    "original_filename" TEXT NOT NULL,
    "storage_key" TEXT,
    "file_format" TEXT NOT NULL,
    "file_size_bytes" BIGINT,
    "row_count" INTEGER NOT NULL DEFAULT 0,
    "processed_count" INTEGER NOT NULL DEFAULT 0,
    "error_count" INTEGER NOT NULL DEFAULT 0,
    "idempotency_key" TEXT NOT NULL,
    "source" TEXT,
    "source_authority" TEXT,
    "reason" TEXT,
    "approving_admin_user_uuid" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "import_job_pkey" PRIMARY KEY ("import_job_id")
);

-- CreateTable
CREATE TABLE "import_job_row" (
    "row_id" BIGSERIAL NOT NULL,
    "import_job_id" BIGINT NOT NULL,
    "row_number" INTEGER NOT NULL,
    "external_reference" TEXT,
    "raw_data" JSONB NOT NULL DEFAULT '{}',
    "status" "ImportRowStatus" NOT NULL DEFAULT 'PENDING',
    "duplicate_person_id" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMP(3),

    CONSTRAINT "import_job_row_pkey" PRIMARY KEY ("row_id")
);

-- CreateTable
CREATE TABLE "import_error_log" (
    "error_id" BIGSERIAL NOT NULL,
    "import_job_id" BIGINT NOT NULL,
    "row_id" BIGINT,
    "error_code" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "field_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_error_log_pkey" PRIMARY KEY ("error_id")
);

-- CreateTable
CREATE TABLE "notification_registry" (
    "notification_id" BIGSERIAL NOT NULL,
    "notification_uuid" UUID NOT NULL,
    "recipient_user_uuid" UUID NOT NULL,
    "category" "NotificationCategory" NOT NULL,
    "event_type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "related_entity_type" TEXT,
    "related_entity_uuid" UUID,
    "action_url_or_route" TEXT,
    "information_status" "InformationStatus" NOT NULL DEFAULT 'VERIFIED',
    "read_at" TIMESTAMP(3),
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_registry_pkey" PRIMARY KEY ("notification_id")
);

-- CreateTable
CREATE TABLE "notification_event" (
    "event_id" BIGSERIAL NOT NULL,
    "event_uuid" UUID NOT NULL,
    "event_type" TEXT NOT NULL,
    "source_module" TEXT NOT NULL,
    "source_entity_uuid" UUID,
    "idempotency_key" TEXT NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "processing_status" "EventProcessingStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMP(3),

    CONSTRAINT "notification_event_pkey" PRIMARY KEY ("event_id")
);

-- CreateTable
CREATE TABLE "notification_delivery" (
    "delivery_id" BIGSERIAL NOT NULL,
    "notification_id" BIGINT NOT NULL,
    "channel" "DeliveryChannel" NOT NULL,
    "delivery_status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "provider_reference" TEXT,
    "last_error_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "delivered_at" TIMESTAMP(3),

    CONSTRAINT "notification_delivery_pkey" PRIMARY KEY ("delivery_id")
);

-- CreateTable
CREATE TABLE "discovery_event" (
    "discovery_id" BIGSERIAL NOT NULL,
    "event_uuid" UUID NOT NULL,
    "discovery_type" TEXT NOT NULL,
    "related_person_uuid" UUID,
    "related_relationship_uuid" UUID,
    "verification_status" TEXT NOT NULL,
    "source_event_uuid" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "discovery_event_pkey" PRIMARY KEY ("discovery_id")
);

-- CreateTable
CREATE TABLE "discovery_recipient" (
    "discovery_recipient_id" BIGSERIAL NOT NULL,
    "discovery_id" BIGINT NOT NULL,
    "recipient_user_uuid" UUID NOT NULL,
    "notification_id" BIGINT,
    "access_checked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "discovery_recipient_pkey" PRIMARY KEY ("discovery_recipient_id")
);

-- CreateTable
CREATE TABLE "message_conversation" (
    "conversation_id" BIGSERIAL NOT NULL,
    "conversation_uuid" UUID NOT NULL,
    "conversation_type" TEXT NOT NULL DEFAULT 'DIRECT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "message_conversation_pkey" PRIMARY KEY ("conversation_id")
);

-- CreateTable
CREATE TABLE "message_participant" (
    "participant_id" BIGSERIAL NOT NULL,
    "conversation_id" BIGINT NOT NULL,
    "user_uuid" UUID NOT NULL,
    "display_alias" TEXT NOT NULL,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_read_at" TIMESTAMP(3),
    "is_muted" BOOLEAN NOT NULL DEFAULT false,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "inbox_deleted_at" TIMESTAMP(3),

    CONSTRAINT "message_participant_pkey" PRIMARY KEY ("participant_id")
);

-- CreateTable
CREATE TABLE "message_request" (
    "request_id" BIGSERIAL NOT NULL,
    "sender_user_uuid" UUID NOT NULL,
    "recipient_user_uuid" UUID NOT NULL,
    "initial_message" TEXT NOT NULL,
    "status" "MessageRequestStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),

    CONSTRAINT "message_request_pkey" PRIMARY KEY ("request_id")
);

-- CreateTable
CREATE TABLE "message_registry" (
    "message_id" BIGSERIAL NOT NULL,
    "message_uuid" UUID NOT NULL,
    "conversation_id" BIGINT NOT NULL,
    "sender_user_uuid" UUID NOT NULL,
    "message_type" TEXT NOT NULL DEFAULT 'TEXT',
    "message_content" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "edited_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "delivery_status" TEXT NOT NULL DEFAULT 'SENT',

    CONSTRAINT "message_registry_pkey" PRIMARY KEY ("message_id")
);

-- CreateTable
CREATE TABLE "user_block_registry" (
    "block_id" BIGSERIAL NOT NULL,
    "blocker_user_uuid" UUID NOT NULL,
    "blocked_user_uuid" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_block_registry_pkey" PRIMARY KEY ("block_id")
);

-- CreateTable
CREATE TABLE "message_report" (
    "report_id" BIGSERIAL NOT NULL,
    "reporter_user_uuid" UUID NOT NULL,
    "reported_user_uuid" UUID NOT NULL,
    "conversation_id" BIGINT,
    "message_id" BIGINT,
    "report_category" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "assigned_to" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "message_report_pkey" PRIMARY KEY ("report_id")
);

-- CreateTable
CREATE TABLE "message_audit_logs" (
    "audit_id" BIGSERIAL NOT NULL,
    "actor_user_uuid" UUID NOT NULL,
    "conversation_id" BIGINT,
    "message_id" BIGINT,
    "action" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "message_audit_logs_pkey" PRIMARY KEY ("audit_id")
);

-- CreateTable
CREATE TABLE "vvft_audit_logs" (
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

    CONSTRAINT "vvft_audit_logs_pkey" PRIMARY KEY ("audit_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_person_master_uuid" ON "person_master"("person_uuid");

-- CreateIndex
CREATE INDEX "person_name_registry_person_id_idx" ON "person_name_registry"("person_id");

-- CreateIndex
CREATE INDEX "person_name_registry_normalized_name_idx" ON "person_name_registry"("normalized_name");

-- CreateIndex
CREATE INDEX "person_name_registry_phonetic_code_idx" ON "person_name_registry"("phonetic_code");

-- CreateIndex
CREATE INDEX "person_attribute_claim_person_id_attribute_key_idx" ON "person_attribute_claim"("person_id", "attribute_key");

-- CreateIndex
CREATE UNIQUE INDEX "uq_relationship_uuid" ON "relationship_registry"("relationship_uuid");

-- CreateIndex
CREATE INDEX "relationship_registry_from_person_id_relationship_type_idx" ON "relationship_registry"("from_person_id", "relationship_type");

-- CreateIndex
CREATE INDEX "relationship_registry_to_person_id_relationship_type_idx" ON "relationship_registry"("to_person_id", "relationship_type");

-- CreateIndex
CREATE INDEX "relationship_registry_verification_status_idx" ON "relationship_registry"("verification_status");

-- CreateIndex
CREATE INDEX "relationship_assertion_subject_person_id_idx" ON "relationship_assertion"("subject_person_id");

-- CreateIndex
CREATE INDEX "relationship_assertion_object_person_id_idx" ON "relationship_assertion"("object_person_id");

-- CreateIndex
CREATE INDEX "identity_resolution_source_person_id_idx" ON "identity_resolution"("source_person_id");

-- CreateIndex
CREATE INDEX "identity_resolution_candidate_person_id_idx" ON "identity_resolution"("candidate_person_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_family_group_uuid" ON "family_group"("family_group_uuid");

-- CreateIndex
CREATE INDEX "family_group_member_family_group_id_idx" ON "family_group_member"("family_group_id");

-- CreateIndex
CREATE INDEX "family_group_member_user_uuid_idx" ON "family_group_member"("user_uuid");

-- CreateIndex
CREATE UNIQUE INDEX "uq_user_submission_uuid" ON "user_submission"("submission_uuid");

-- CreateIndex
CREATE INDEX "user_submission_submitter_user_uuid_idx" ON "user_submission"("submitter_user_uuid");

-- CreateIndex
CREATE INDEX "user_submission_submission_status_idx" ON "user_submission"("submission_status");

-- CreateIndex
CREATE INDEX "submission_change_set_submission_id_idx" ON "submission_change_set"("submission_id");

-- CreateIndex
CREATE INDEX "submission_review_submission_id_idx" ON "submission_review"("submission_id");

-- CreateIndex
CREATE INDEX "submission_comment_submission_id_idx" ON "submission_comment"("submission_id");

-- CreateIndex
CREATE INDEX "submission_status_history_submission_id_idx" ON "submission_status_history"("submission_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_masterdata_category_code" ON "masterdata_category"("code");

-- CreateIndex
CREATE INDEX "masterdata_value_normalized_name_idx" ON "masterdata_value"("normalized_name");

-- CreateIndex
CREATE INDEX "masterdata_value_proposal_status_idx" ON "masterdata_value"("proposal_status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_masterdata_value_category_code" ON "masterdata_value"("category_id", "code");

-- CreateIndex
CREATE INDEX "person_masterdata_mapping_person_id_idx" ON "person_masterdata_mapping"("person_id");

-- CreateIndex
CREATE INDEX "person_masterdata_mapping_value_id_idx" ON "person_masterdata_mapping"("value_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_location_uuid" ON "location_master"("location_uuid");

-- CreateIndex
CREATE INDEX "location_master_parent_location_id_idx" ON "location_master"("parent_location_id");

-- CreateIndex
CREATE INDEX "location_master_normalized_name_idx" ON "location_master"("normalized_name");

-- CreateIndex
CREATE UNIQUE INDEX "uq_evidence_uuid" ON "evidence_registry"("evidence_uuid");

-- CreateIndex
CREATE UNIQUE INDEX "uq_import_uuid" ON "import_job"("import_uuid");

-- CreateIndex
CREATE UNIQUE INDEX "uq_import_idempotency_key" ON "import_job"("idempotency_key");

-- CreateIndex
CREATE INDEX "import_job_row_import_job_id_idx" ON "import_job_row"("import_job_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_import_row" ON "import_job_row"("import_job_id", "row_number");

-- CreateIndex
CREATE INDEX "import_error_log_import_job_id_idx" ON "import_error_log"("import_job_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_notification_uuid" ON "notification_registry"("notification_uuid");

-- CreateIndex
CREATE INDEX "notification_registry_recipient_user_uuid_read_at_idx" ON "notification_registry"("recipient_user_uuid", "read_at");

-- CreateIndex
CREATE INDEX "notification_registry_recipient_user_uuid_created_at_idx" ON "notification_registry"("recipient_user_uuid", "created_at");

-- CreateIndex
CREATE INDEX "notification_registry_category_idx" ON "notification_registry"("category");

-- CreateIndex
CREATE UNIQUE INDEX "uq_notification_event_uuid" ON "notification_event"("event_uuid");

-- CreateIndex
CREATE UNIQUE INDEX "uq_notification_event_idempotency" ON "notification_event"("idempotency_key");

-- CreateIndex
CREATE INDEX "notification_event_processing_status_idx" ON "notification_event"("processing_status");

-- CreateIndex
CREATE INDEX "notification_delivery_notification_id_idx" ON "notification_delivery"("notification_id");

-- CreateIndex
CREATE INDEX "notification_delivery_delivery_status_idx" ON "notification_delivery"("delivery_status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_discovery_event_uuid" ON "discovery_event"("event_uuid");

-- CreateIndex
CREATE UNIQUE INDEX "uq_discovery_recipient" ON "discovery_recipient"("discovery_id", "recipient_user_uuid");

-- CreateIndex
CREATE UNIQUE INDEX "uq_conversation_uuid" ON "message_conversation"("conversation_uuid");

-- CreateIndex
CREATE INDEX "message_participant_user_uuid_idx" ON "message_participant"("user_uuid");

-- CreateIndex
CREATE UNIQUE INDEX "uq_participant" ON "message_participant"("conversation_id", "user_uuid");

-- CreateIndex
CREATE INDEX "message_request_recipient_user_uuid_status_idx" ON "message_request"("recipient_user_uuid", "status");

-- CreateIndex
CREATE INDEX "message_request_sender_user_uuid_idx" ON "message_request"("sender_user_uuid");

-- CreateIndex
CREATE UNIQUE INDEX "uq_message_uuid" ON "message_registry"("message_uuid");

-- CreateIndex
CREATE INDEX "message_registry_conversation_id_created_at_idx" ON "message_registry"("conversation_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_block_pair" ON "user_block_registry"("blocker_user_uuid", "blocked_user_uuid");

-- CreateIndex
CREATE INDEX "message_report_status_idx" ON "message_report"("status");

-- CreateIndex
CREATE INDEX "message_audit_logs_conversation_id_idx" ON "message_audit_logs"("conversation_id");

-- CreateIndex
CREATE INDEX "message_audit_logs_timestamp_idx" ON "message_audit_logs"("timestamp");

-- CreateIndex
CREATE INDEX "vvft_audit_logs_actor_user_uuid_idx" ON "vvft_audit_logs"("actor_user_uuid");

-- CreateIndex
CREATE INDEX "vvft_audit_logs_entity_type_entity_uuid_idx" ON "vvft_audit_logs"("entity_type", "entity_uuid");

-- CreateIndex
CREATE INDEX "vvft_audit_logs_timestamp_idx" ON "vvft_audit_logs"("timestamp");

-- CreateIndex
CREATE INDEX "vvft_audit_logs_module_idx" ON "vvft_audit_logs"("module");

-- AddForeignKey
ALTER TABLE "person_master" ADD CONSTRAINT "person_master_merged_into_person_id_fkey" FOREIGN KEY ("merged_into_person_id") REFERENCES "person_master"("person_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_profile" ADD CONSTRAINT "person_profile_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person_master"("person_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_profile" ADD CONSTRAINT "person_profile_birth_location_id_fkey" FOREIGN KEY ("birth_location_id") REFERENCES "location_master"("location_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_profile" ADD CONSTRAINT "person_profile_death_location_id_fkey" FOREIGN KEY ("death_location_id") REFERENCES "location_master"("location_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_name_registry" ADD CONSTRAINT "person_name_registry_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person_master"("person_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_name_registry" ADD CONSTRAINT "person_name_registry_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "evidence_registry"("evidence_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_attribute_claim" ADD CONSTRAINT "person_attribute_claim_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person_master"("person_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_attribute_claim" ADD CONSTRAINT "person_attribute_claim_source_submission_id_fkey" FOREIGN KEY ("source_submission_id") REFERENCES "user_submission"("submission_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_attribute_claim" ADD CONSTRAINT "person_attribute_claim_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "evidence_registry"("evidence_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_registry" ADD CONSTRAINT "relationship_registry_from_person_id_fkey" FOREIGN KEY ("from_person_id") REFERENCES "person_master"("person_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_registry" ADD CONSTRAINT "relationship_registry_to_person_id_fkey" FOREIGN KEY ("to_person_id") REFERENCES "person_master"("person_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_assertion" ADD CONSTRAINT "relationship_assertion_subject_person_id_fkey" FOREIGN KEY ("subject_person_id") REFERENCES "person_master"("person_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_assertion" ADD CONSTRAINT "relationship_assertion_object_person_id_fkey" FOREIGN KEY ("object_person_id") REFERENCES "person_master"("person_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_assertion" ADD CONSTRAINT "relationship_assertion_source_submission_id_fkey" FOREIGN KEY ("source_submission_id") REFERENCES "user_submission"("submission_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_assertion" ADD CONSTRAINT "relationship_assertion_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "evidence_registry"("evidence_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_evidence" ADD CONSTRAINT "relationship_evidence_relationship_id_fkey" FOREIGN KEY ("relationship_id") REFERENCES "relationship_registry"("relationship_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_evidence" ADD CONSTRAINT "relationship_evidence_assertion_id_fkey" FOREIGN KEY ("assertion_id") REFERENCES "relationship_assertion"("assertion_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_evidence" ADD CONSTRAINT "relationship_evidence_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "evidence_registry"("evidence_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_group_member" ADD CONSTRAINT "family_group_member_family_group_id_fkey" FOREIGN KEY ("family_group_id") REFERENCES "family_group"("family_group_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_group_member" ADD CONSTRAINT "family_group_member_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person_master"("person_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_group_invitation" ADD CONSTRAINT "family_group_invitation_family_group_id_fkey" FOREIGN KEY ("family_group_id") REFERENCES "family_group"("family_group_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_submission" ADD CONSTRAINT "user_submission_family_group_id_fkey" FOREIGN KEY ("family_group_id") REFERENCES "family_group"("family_group_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_submission" ADD CONSTRAINT "user_submission_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person_master"("person_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_change_set" ADD CONSTRAINT "submission_change_set_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "user_submission"("submission_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_review" ADD CONSTRAINT "submission_review_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "user_submission"("submission_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_comment" ADD CONSTRAINT "submission_comment_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "user_submission"("submission_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_status_history" ADD CONSTRAINT "submission_status_history_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "user_submission"("submission_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "masterdata_value" ADD CONSTRAINT "masterdata_value_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "masterdata_category"("category_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "masterdata_value" ADD CONSTRAINT "masterdata_value_associated_community_value_id_fkey" FOREIGN KEY ("associated_community_value_id") REFERENCES "masterdata_value"("value_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "masterdata_value" ADD CONSTRAINT "masterdata_value_mapped_to_value_id_fkey" FOREIGN KEY ("mapped_to_value_id") REFERENCES "masterdata_value"("value_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_masterdata_mapping" ADD CONSTRAINT "person_masterdata_mapping_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person_master"("person_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_masterdata_mapping" ADD CONSTRAINT "person_masterdata_mapping_value_id_fkey" FOREIGN KEY ("value_id") REFERENCES "masterdata_value"("value_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location_master" ADD CONSTRAINT "location_master_parent_location_id_fkey" FOREIGN KEY ("parent_location_id") REFERENCES "location_master"("location_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_job_row" ADD CONSTRAINT "import_job_row_import_job_id_fkey" FOREIGN KEY ("import_job_id") REFERENCES "import_job"("import_job_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_error_log" ADD CONSTRAINT "import_error_log_import_job_id_fkey" FOREIGN KEY ("import_job_id") REFERENCES "import_job"("import_job_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_error_log" ADD CONSTRAINT "import_error_log_row_id_fkey" FOREIGN KEY ("row_id") REFERENCES "import_job_row"("row_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_delivery" ADD CONSTRAINT "notification_delivery_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notification_registry"("notification_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovery_recipient" ADD CONSTRAINT "discovery_recipient_discovery_id_fkey" FOREIGN KEY ("discovery_id") REFERENCES "discovery_event"("discovery_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discovery_recipient" ADD CONSTRAINT "discovery_recipient_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notification_registry"("notification_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_participant" ADD CONSTRAINT "message_participant_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "message_conversation"("conversation_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_registry" ADD CONSTRAINT "message_registry_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "message_conversation"("conversation_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_report" ADD CONSTRAINT "message_report_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "message_conversation"("conversation_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_report" ADD CONSTRAINT "message_report_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "message_registry"("message_id") ON DELETE SET NULL ON UPDATE CASCADE;
