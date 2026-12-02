# Table Relationships

Cross-table map. PRD §17, §20.8, §21.2. **No cross-database foreign keys.** Within a project, standard FKs. Cross-project links are **stable UUIDs**.

---

## Project boundary

```
UAM (vvft-uam)                              VVFT (vvft-family-tree)
----------------------------                --------------------------------
auth.users (Supabase-managed)   --uuid-->   *_user_uuid fields (no FK)
user_profiles.user_uuid                     person_master.created_by_user_uuid
role_master / permission_master             relationship_registry.created_by_user_uuid
user_role_assignments.user_uuid             user_submission.submitter_user_uuid
user_notification_preferences.user_uuid     family_group_member.user_uuid
(UAM prefs read by Notifications)           message_participant.user_uuid
                                            notification_registry.recipient_user_uuid
                                            ... messaging/audit user uuids
```

Cross-project references are resolved via the **UAM identity service**, not SQL joins. **Messaging doesn't query UAM auth tables.**

## UAM internal FKs

- `user_profiles.user_uuid` ↔ Supabase `auth.users.id` (app-managed, no Prisma FK)
- `role_permissions.role_id` → `role_master`; `role_permissions.permission_id` → `permission_master`
- `user_role_assignments.role_id` → `role_master`; `user_role_assignments.assigned_by_user_uuid` → user (soft)
- `user_sessions.user_uuid`, `user_mfa_settings.user_uuid`, `user_mfa_recovery_codes.user_uuid`, `user_login_history.user_uuid`, `password_reset_audit.user_uuid` → user (soft)
- audit `actor_user_uuid` soft refs (no FK; survive user deletion)

## VVFT internal FKs

**Persons**
- `person_profile.person_id` → `person_master`
- `person_profile.birth_location_id` / `death_location_id` → `location_master`
- `person_name_registry.person_id` → `person_master`; `person_name_registry.evidence_id` → `evidence_registry`
- `person_attribute_claim.person_id` → `person_master`; `.evidence_id` → `evidence_registry`; `.source_submission_id` → `user_submission`
- `person_masterdata_mapping.person_id` → `person_master`; `.value_id` → `masterdata_value`
- `person_master.merged_into_person_id` → `person_master`
- `location_master.parent_location_id` → `location_master`
- `masterdata_value.associated_community_value_id` → `masterdata_value`; `.mapped_to_value_id` → `masterdata_value`; `.category_id` → `masterdata_category`
- `masterdata_value` proposed/reviewed user uuids soft refs

**Relationships**
- `relationship_registry.from_person_id` / `to_person_id` → `person_master`
- `relationship_assertion.subject_person_id` → `person_master`; `.object_person_id` → `person_master` (nullable); `.evidence_id` → `evidence_registry`; `.source_submission_id` → `user_submission`
- `relationship_evidence.relationship_id` → `relationship_registry`; `.assertion_id` → `relationship_assertion`; `.evidence_id` → `evidence_registry`
- `identity_resolution.source_person_id` / `candidate_person_id` → `person_master`
- `identity_merge_audit.source_person_id` / `target_person_id` → `person_master`

**Family groups**
- `family_group_member.family_group_id` → `family_group`; `.person_id` → `person_master`
- `family_group_invitation.family_group_id` → `family_group`

**Submissions**
- `user_submission.person_id` → `person_master`; `.family_group_id` → `family_group`
- `submission_change_set.submission_id` → `user_submission`
- `submission_review.submission_id` → `user_submission`
- `submission_comment.submission_id` → `user_submission`
- `submission_status_history.submission_id` → `user_submission`
- `person_attribute_claim.source_submission_id` / `relationship_assertion.source_submission_id` → `user_submission`

**Evidence**
- `evidence_registry.associated_entity_uuid` (polymorphic, no FK); referenced by name/claim/relationship/evidence links

**Imports**
- `import_job_row.import_job_id` → `import_job`; `.duplicate_person_id` → `person_master`
- `import_error_log.import_job_id` → `import_job`; `.row_id` → `import_job_row`

**Notifications**
- `notification_delivery.notification_id` → `notification_registry`
- `discovery_recipient.discovery_id` → `discovery_event`; `.notification_id` → `notification_registry`
- `notification_event` self-contained payload (no FK); `discovery_event.source_event_uuid` → `notification_event` (soft); `discovery_event.related_person_uuid`/`related_relationship_uuid` soft

**Messaging**
- `message_participant.conversation_id` → `message_conversation`
- `message_registry.conversation_id` → `message_conversation`
- `message_report.conversation_id` → `message_conversation`; `.message_id` → `message_registry`
- `message_audit_logs.conversation_id` → `message_conversation`; `.message_id` → `message_registry`
- `message_request` / `user_block_registry` user uuids soft (UAM)

## Symmetric relationship ordering

SPOUSE_OF / SIBLING_OF stored once with `LEAST(from,to)`, `GREATEST(from,to)`; unique index prevents reverse duplicates. See [MIGRATION_GUIDELINES.md](MIGRATION_GUIDELINES.md).

## Symmetric vs directed recap

- Directed: PARENT_OF, FATHER_OF, MOTHER_OF, ADOPTIVE_PARENT_OF, STEP_PARENT_OF, GUARDIAN_OF
- Symmetric: SPOUSE_OF, SIBLING_OF
