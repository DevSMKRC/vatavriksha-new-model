# VVFT Database (`vvft-family-tree`)

Independent Supabase PostgreSQL project #2. PRD §6.2, §17. Genealogy + family data. **Normalized relational model is source of truth.** RLS on every exposed table. No cross-DB FKs; UAM identity = external `*_user_uuid`. Schema: `prisma/vvft/schema.prisma`. Migrations: `prisma/vvft/migrations/`. Status: schema prepared; no migration applied.

---

## Conventions
- `person_id BIGINT GENERATED ALWAYS AS IDENTITY` + `person_uuid UUID UNIQUE`; other entities `*_id BIGINT IDENTITY` + optional `*_uuid`. Phones TEXT. `created_at`/`updated_at`. `profile_data JSONB` read-model only. `gen_random_uuid()`. Append-only audit/outbox/merge-audit.
- `*_user_uuid` references Supabase user UUID (UAM); no auth secrets stored.

## Core identity & profile

### `person_master`
`person_id` PK; `person_uuid` UNIQUE NOT NULL; `record_status` (`ACTIVE,INACTIVE,MERGED,DELETED`); `merged_into_person_id`→person_master nullable; `created_by_user_uuid`; `created_at`,`updated_at`. **Not identified solely by name.** RLS + pending/private gating.

### `person_profile`
`person_id` PK→person_master; `display_name`; `gender_code`; `date_of_birth` nullable; `dob_precision`; `date_of_death` nullable; `dod_precision`; `birth_location_id`→location_master nullable; `death_location_id` nullable; `email` nullable; `phone` TEXT nullable (**access-controlled; never in messaging**); `profile_data JSONB NOT NULL {}`; `schema_version INT NOT NULL 1`; `updated_at TIMESTAMPTZ NOT NULL`. Generated transactionally from accepted records. **Unknowns remain null; nothing invented.** PRD §17.6 illustrative shape (schema_version 1; identity/paternal/maternal/siblings/own_family/ancestral_profile). **Never trust client profile JSON.**

### `person_name_registry`
`name_id`; `person_id`; `original_name`; `normalized_name`; `given_name`; `middle_name`; `family_name`; `language_code`; `script_code`; `phonetic_code`; `name_type`; `naming_convention`; `is_primary`; `evidence_id`→evidence_registry nullable; `created_at`. Partial unique one primary/person. Index `normalized_name`,`phonetic_code`. **Original retained; no universal first/middle/last.** Supports aliases/transliteration.

### `person_attribute_claim`
`claim_id`; `person_id`; `attribute_key`; `original_value`; `normalized_value` nullable; `value_language_code`; `asserted_by_user_uuid`; `source_submission_id`→user_submission nullable; `evidence_id` nullable; `confidence_score`; `claim_status`; `created_at`. **Source claims separate from canonical; originals preserved.** Gothra/Pravara/etc via `person_masterdata_mapping` + claims; **proposed values not auto-published.**

## Relationships

### `relationship_registry`
`relationship_id`; `relationship_uuid`; `from_person_id`→person_master; `to_person_id`→person_master; `relationship_type`; `relationship_category`; `verification_status`; `confidence_score`; `is_user_confirmed`; `valid_from`; `valid_to`; `relationship_details JSONB`; `created_by_user_uuid`; `created_at`,`updated_at`. CHECK `from<>to`. **Symmetric (SPOUSE_OF,SIBLING_OF): canonical ordering + unique no-reverse-duplicate.** Spouse details (marriage/partnership date+precision, location, status, end date, end reason, notes) in `relationship_details`. **No BIOLOGICAL spouse.** Multiple spouses. **Every accepted spouse = canonical row; spouse JSON read-model only.** Child types list; >2 parents allowed. Indexes `(from,type)`,`(to,type)`,`verification_status`. Pending not exposed unauthorized.

### `relationship_assertion`
`assertion_id`; `subject_person_id`; `object_person_id`→person_master **nullable (unresolved)**; `relationship_type`; `relationship_category`; `asserted_by_user_uuid`; `source_submission_id`; `assertion_details JSONB`; `evidence_id`; `confidence_score`; `review_status`; `created_at`. **Original claims separate; original names retained; unknown identity allowed.** Canonical only after approval; conflicts not silently overwritten.

### `relationship_evidence`
`relationship_evidence_id`; `relationship_id` nullable; `assertion_id` nullable; `evidence_id`→evidence_registry; `created_at`. Evidence linkable to canonical + assertions.

### `identity_resolution`
`resolution_id`; `source_person_id`; `candidate_person_id`; `match_score`; `matching_method`; `matching_features JSONB`; `model_version`; `status`; `reviewer_user_uuid`; `reviewed_at`; `created_at`. CHECK `source<>candidate`; unique unordered pair (partial); **score never auto-merges; authorized review required;** matching signals (name/phonetic/normalized/alt/birth/father/mother/spouse/siblings/location/family).

### `identity_merge_audit` (append-only)
`merge_id`; `source_person_id`; `target_person_id`; `merged_by_user_uuid`; `review_reference`; `match_score`; `details JSONB`; `created_at`. **Immutable.** Only authorized SA/Admin.

## Family management

### `family_group`
`family_group_id`; `family_group_uuid`; `name`; `description`; `created_by_user_uuid`; `status`; `created_at`,`updated_at`. **Sharing/ownership rules = PRD §33 #1 (open).**

### `family_group_member`
`member_id`; `family_group_id`; `user_uuid` nullable; `person_id`→person_master nullable; `membership_role` (e.g. `OWNER,ADMIN,CONTRIBUTOR,VIEWER`; **separate from platform roles**); `status`; `joined_at`; `left_at`. Partial unique active. **Resource-level access; notification scope.**

### `family_group_invitation`
`invitation_id`; `family_group_id`; `invited_user_uuid` nullable; `invited_email` access-controlled nullable; `invited_by_user_uuid`; `token_hash`; `status`; `created_at`; `responded_at`; `expires_at`. No PII leak in notifications.

## Submissions & approvals (PRD §14)

### `user_submission`
`submission_id`; `submission_uuid`; `submitter_user_uuid`; `family_group_id` nullable; `submission_type`; `submission_status` (`DRAFT,SUBMITTED,UNDER_REVIEW,APPROVED,REJECTED,NEEDS_CORRECTION,RESUBMITTED,WITHDRAWN`); `person_id`→person_master nullable; `original_payload JSONB` (**preserve original**); `original_paragraph` nullable (**AI original preserved**); `proposed_changes JSONB`; `source` (`MANUAL,AI_EXTRACTION,IMPORT,ADMIN`); `created_at`,`submitted_at`,`updated_at`. **All user-created family submissions need approval before canonical; rejected kept; nothing silently overwritten.**

### `submission_change_set`
`change_id`; `submission_id`; `entity_type`; `entity_uuid`; `field_name`; `old_value`; `new_value`; `applied_at` nullable; `created_at`. **Conflicts visible; applied only on transactional approval.**

### `submission_review`
`review_id`; `submission_id`; `reviewer_user_uuid`; `decision` (`APPROVE,REJECT,NEEDS_CORRECTION`); `reason` (**mandatory on reject**); `internal_comment`; `created_at`. **Only authorized Admin/SA; never own; Support can't approve; logged.**

### `submission_comment`
`comment_id`; `submission_id`; `author_user_uuid`; `visibility` (`INTERNAL,CONTRIBUTOR`); `body`; `created_at`. Internal vs contributor.

### `submission_status_history`
`history_id`; `submission_id`; `from_status`; `to_status`; `changed_by_user_uuid`; `reason`; `created_at`. **Full history; every decision logged.**

## Master data (PRD §11, §17.5)

### `masterdata_category`
`category_id`; `code` UNIQUE; `name`; `description`; `is_configurable`; `created_at`. (Gothra, Pravara, Community, Sub-community, Family name, Lineage, Family deity/tradition, Ancestral village, + configurable.)

### `masterdata_value`
`value_id`; `category_id`; `code`; `display_name`; `normalized_name`; `alternate_spellings JSONB`; `language_code`; `description`; `associated_community_value_id` nullable self; `source_notes`; `proposal_status` (`PENDING_APPROVAL,APPROVED,REJECTED,MAPPED_TO_EXISTING`); `proposed_by_user_uuid`; `reviewed_by_user_uuid`; `mapped_to_value_id` nullable self; `created_at`,`updated_at`. **Proposed master data requires admin review; not auto-published; originals retained; duplicate check; map to existing.** Propose-new fields (name, spelling variations, language, description, associated community, source). Searchable dropdowns.

### `person_masterdata_mapping`
`mapping_id`; `person_id`; `value_id`→masterdata_value; `attribute`; `original_value` retained; `source`; `created_at`. Multi-valued.

### `location_master`
`location_id`; `location_uuid`; `parent_location_id` nullable self; `location_type`; `name`; `normalized_name`; `language_code`; `code`; `country_code`; `administrative_level`; `is_canonical`; `created_at`. **Hierarchical; originals retained + canonical mapping.** RLS.

## Evidence & imports (PRD §18, §12, §15)

### `evidence_registry`
`evidence_id`; `evidence_uuid`; `source_type` (`FAMILY_DOCUMENT,PHOTOGRAPH,ORAL_TESTIMONY,PUBLIC_RECORD,HISTORICAL_DOCUMENT,ARCHIVAL_REFERENCE,OTHER`); `description`; `storage_key`; `bucket_name`; `language_code`; `contributor_user_uuid`; `source_date`; `confidence_score`; `review_status`; `associated_entity_type`; `associated_entity_uuid`; `created_at`. **Private bucket + signed URL + authz.** Evidence linkable to person/name/attribute/assertion/canonical/submission.

### `import_job`
`import_job_id`; `import_uuid`; `requested_by_user_uuid`; `job_type` (`USER_IMPORT,ADMIN_BULK`); `mode` (`VALIDATION_ONLY,PENDING_SUBMISSIONS,APPROVED_DIRECT`); `status` (`PENDING,PROCESSING,COMPLETED,FAILED,CANCELLED`); `original_filename`; `storage_key`; `file_format` (`.xlsx,.csv`); `file_size_bytes`; `row_count`; `processed_count`; `error_count`; `idempotency_key` UNIQUE; `source`; `source_authority` nullable; `reason` nullable; `approving_admin_user_uuid` nullable; `created_at`,`started_at`,`completed_at`. **Async; batch; retries; cancellation; idempotent (no dupes on re-upload); original file preserved; import history.** Admin direct-approved records admin+source+authority+reason; **never silently overwrite canonical.** `.xlsx/.csv`; size/row limits; stable external refs. Imported user data → normal approval. (Admin independent module.)

### `import_job_row`
`row_id`; `import_job_id`; `row_number`; `external_reference`; `raw_data JSONB`; `status` (`PENDING,VALIDATED,INVALID,IMPORTED,SKIPPED,DUPLICATE`); `duplicate_person_id` nullable; `created_at`,`processed_at`. **No invalid rows silently discarded; row-level errors; error report; original retained.**

### `import_error_log`
`error_id`; `import_job_id`; `row_id` nullable; `error_code`; `message`; `field_name`; `created_at`.

## Notifications & discovery (PRD §19)

### `notification_registry`
`notification_id`; `notification_uuid`; `recipient_user_uuid`; `category`; `event_type`; `title`; `message`; `related_entity_type`; `related_entity_uuid`; `action_url_or_route`; `information_status` (`VERIFIED,PENDING_APPROVAL,POSSIBLE_MATCH,AI_SUGGESTION`); `read_at`; `archived_at`; `created_at`. **Recipient-only; no unauthorized; no masked PII/private; read/archive; pagination.** Verified vs pending vs possible-match vs AI distinguished.

### `notification_event` (transactional outbox)
`event_id`; `event_uuid`; `event_type`; `source_module`; `source_entity_uuid`; `idempotency_key` UNIQUE; `payload JSONB`; `processing_status`; `created_at`,`processed_at`. **Written in same txn; consumers idempotent; recoverable; fired after commit.**

### `notification_delivery`
`delivery_id`; `notification_id`; `channel` (`IN_APP,EMAIL,...`); `delivery_status`; `attempt_count`; `provider_reference`; `last_error_code`; `created_at`,`delivered_at`. **Retry eligible failures safely; track status.** Multi-channel architecture.

### `discovery_event`
`discovery_id`; `event_uuid`; `discovery_type`; `related_person_uuid`; `related_relationship_uuid`; `verification_status`; `source_event_uuid`; `created_at`. Approved-family events; **doesn't approve/change canonical.**

### `discovery_recipient`
`discovery_recipient_id`; `discovery_id`; `recipient_user_uuid`; `notification_id` nullable; `access_checked_at`; `created_at`. **Access + prefs checked; no duplicate events; notify only authorized.** Preferences in UAM.

## Messaging (PRD §20)

### `message_conversation`
`conversation_id`; `conversation_uuid`; `conversation_type`; `created_at`,`updated_at`; `status`. **Participant-only.**

### `message_participant`
`participant_id`; `conversation_id`; `user_uuid`; `display_alias` (**masked/system alias; no email/phone/login**); `joined_at`; `last_read_at`; `is_muted`; `is_archived`; `inbox_deleted_at` nullable. Unread counts. **Delete-from-inbox doesn't delete other party's messages or moderation records.** RLS participant-only; blocked check.

### `message_request`
`request_id`; `sender_user_uuid`; `recipient_user_uuid`; `initial_message`; `status` (`PENDING,ACCEPTED,DECLINED`); `created_at`,`reviewed_at`. Request→accept→messaging. **Anti-spam limits; blocked prevented; checked before accepting messages.**

### `message_registry`
`message_id`; `message_uuid`; `conversation_id`; `sender_user_uuid`; `message_type`; `message_content`; `created_at`,`edited_at`,`deleted_at`; `delivery_status`. **Participant-only read; sanitize; rate-limit; pagination; no content in ordinary audit logs.** Real-time. Attachments later (private + signed URL).

### `user_block_registry`
`block_id`; `blocker_user_uuid`; `blocked_user_uuid`; `created_at`. UNIQUE pair. **Backend + RLS enforce on every path; no bypass.** Audit.

### `message_report`
`report_id`; `reporter_user_uuid`; `reported_user_uuid`; `conversation_id`; `message_id`; `report_category`; `description`; `status`; `assigned_to`; `created_at`,`resolved_at`. **Moderation restricted + audited; category/reason/refs/optional explanation.**

### `message_audit_logs` (append-only)
`audit_id`; `actor_user_uuid`; `conversation_id`; `message_id`; `action`; `timestamp`; `metadata`. **No message content; moderation access + actions; restricted.**

## Audit (PRD §21)

### `vvft_audit_logs` (append-only)
Full schema; `module`,`entity_type`,`entity_uuid`,`old_values`,`new_values`,`result_status`,... **Server-side/triggers; append-only; no user update/delete; restricted admin; redacted; no message content; sensitive reads; failed privileged.** (Messaging uses `message_audit_logs`.)

## Indexes & integrity
FKs, CHECK, UNIQUE, partial unique; indexes on FKs + searched fields + `created_at`; bounded traversal; pagination; transactions. **RLS everywhere.** Symmetric no-reverse-duplicate + `gen_random_uuid()` + `updated_at` triggers via raw SQL. See [MIGRATION_GUIDELINES.md](MIGRATION_GUIDELINES.md).
