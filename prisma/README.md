# Prisma

Two **independent** Supabase PostgreSQL projects, two schemas, two generated clients, **independent migration histories**. PRD §26, §6.3. See `docs/database/MIGRATION_GUIDELINES.md`.

```
prisma/uam/schema.prisma        UAM  -> uam-client   -> env UAM_DATABASE_URL / UAM_DIRECT_URL
prisma/uam/migrations/          independent history
prisma/vvft/schema.prisma       VVFT -> vvft-client  -> env VVFT_DATABASE_URL / VVFT_DIRECT_URL
prisma/vvft/migrations/         independent history
```

Supabase-managed `auth.users` is not modeled. No cross-DB FKs.

## Commands

```bash
npx prisma generate   --schema prisma/uam/schema.prisma
npx prisma generate   --schema prisma/vvft/schema.prisma
npx prisma validate   --schema prisma/uam/schema.prisma
npx prisma validate   --schema prisma/vvft/schema.prisma
npx prisma migrate dev    --schema prisma/uam/schema.prisma  --name <change>   # against scratch/dev DB
npx prisma migrate dev    --schema prisma/vvft/schema.prisma --name <change>
npx prisma migrate deploy --schema prisma/uam/schema.prisma                    # CI/CD; NOT per request
npx prisma migrate deploy --schema prisma/vvft/schema.prisma
```

## Migrations present

- `..._init` — generated `migrate diff --from-empty`. 
- `..._rls_constraints` — raw SQL: extension, app role + grants, **RLS on every table** (default-deny; policy to app role only), append-only audit + immutable merge triggers, `updated_at`, symmetric no-dup + canonical ordering, CHECK, partial unique, `gen_random_uuid`, RBAC seeds, master-data seeds. 
- `migration_lock.toml`. **Not applied in this environment.**

## Notes

- `*_DATABASE_URL` pooled runtime; `*_DIRECT_URL` direct for migrations. Supabase pooling + `pgbouncer=true`, small `connection_limit`.
- Raw SQL appended in migrations for **RLS**, `append-only` triggers, `updated_at`, `gen_random_uuid()`, `CREATE EXTENSION`, **expression/partial unique indexes**. Not expressible in Prisma schema.
- `person_id` BIGINT IDENTITY + `person_uuid`; phones TEXT; `profile_data` read model only.
- **Generated clients:** output `backend/generated/uam-client` + `backend/generated/vvft-client` (gitignored). run `prisma generate`. Runtime `@prisma/client`. Not committed.



// =============================================================
// Vatavriksha (VVFT) — VVFT (family data) Prisma schema
// Supabase PostgreSQL project: vvft-family-tree
// PRD §6.2, §6.3, §10–§22, §26. Versioned migrations in ./migrations
//
// Normalized relational model is source of truth. profile_data JSON is a
// generated read model only; never trust client-submitted profile JSON.
// UAM identity = external *_user_uuid (Supabase UUID); no auth secrets; no cross-DB FK.
// RLS + raw-SQL constraints (symmetric no-dup, partial unique, CHECK) appended in migrations.
// =============================================================

generator client {
  provider = "prisma-client-js"
  output   = "../../backend/generated/vvft-client"
}

datasource db {
  provider  = "postgresql"
  url       = env("VVFT_DATABASE_URL")
  directUrl = env("VVFT_DIRECT_URL")
}

// ---------- enums ----------

enum RecordStatus {
  ACTIVE
  INACTIVE
  MERGED
  DELETED
}
enum VerificationStatus {
  PENDING
  VERIFIED
  REJECTED
  DISPUTED
  UNKNOWN
}
enum SubmissionStatus {
  DRAFT
  SUBMITTED
  UNDER_REVIEW
  APPROVED
  REJECTED
  NEEDS_CORRECTION
  RESUBMITTED
  WITHDRAWN
}
enum SubmissionSource {
  MANUAL
  AI_EXTRACTION
  IMPORT
  ADMIN
}
enum ReviewDecision {
  APPROVE
  REJECT
  NEEDS_CORRECTION
}
enum CommentVisibility {
  INTERNAL
  CONTRIBUTOR
}
enum MasterDataProposalStatus {
  PENDING_APPROVAL
  APPROVED
  REJECTED
  MAPPED_TO_EXISTING
}
enum EvidenceSourceType {
  FAMILY_DOCUMENT
  PHOTOGRAPH
  ORAL_TESTIMONY
  PUBLIC_RECORD
  HISTORICAL_DOCUMENT
  ARCHIVAL_REFERENCE
  OTHER
}
enum ImportJobType {
  USER_IMPORT
  ADMIN_BULK
}
enum ImportMode {
  VALIDATION_ONLY
  PENDING_SUBMISSIONS
  APPROVED_DIRECT
}
enum ImportJobStatus {
  PENDING
  PROCESSING
  COMPLETED
  FAILED
  CANCELLED
}
enum ImportRowStatus {
  PENDING
  VALIDATED
  INVALID
  IMPORTED
  SKIPPED
  DUPLICATE
}
enum NotificationCategory {
  FAMILY_DISCOVERY
  SUBMISSION
  FAMILY_ACTIVITY
  MESSAGING
  SECURITY
}
enum InformationStatus {
  VERIFIED
  PENDING_APPROVAL
  POSSIBLE_MATCH
  AI_SUGGESTION
}
enum DeliveryChannel {
  IN_APP
  EMAIL
  PUSH
  WHATSAPP
}
enum DeliveryStatus {
  PENDING
  SENT
  DELIVERED
  FAILED
  RETRYING
}
enum EventProcessingStatus {
  PENDING
  PROCESSING
  PROCESSED
  FAILED
}
enum MessageRequestStatus {
  PENDING
  ACCEPTED
  DECLINED
}
enum AuditResultStatus {
  SUCCESS
  FAILURE
  DENIED
}

// Relationship vocabulary (PRD §17.2; final = open decision PRD §33 #3)
enum RelationshipType {
  PARENT_OF
  FATHER_OF
  MOTHER_OF
  ADOPTIVE_PARENT_OF
  STEP_PARENT_OF
  GUARDIAN_OF
  SPOUSE_OF
  SIBLING_OF
}
enum RelationshipCategory {
  // sibling + spouse + child categories share vocabulary namespace; see docs
  FULL_SIBLING
  HALF_SIBLING
  STEP_SIBLING
  ADOPTIVE_SIBLING
  LEGAL_MARRIAGE
  DOMESTIC_PARTNERSHIP
  PARTNERSHIP
  BIOLOGICAL
  ADOPTIVE
  STEP
  FOSTER
  GUARDIAN
  OTHER
  UNKNOWN
}
enum SpouseStatus {
  // in relationship_details too
  CURRENT
  ENDED
  UNKNOWN
}
enum EndReason {
  DIVORCED
  WIDOWED
  ANNULLED
  SEPARATED
  OTHER
  UNKNOWN
}

// ===================== CORE PERSON =====================

model PersonMaster {
  personId           BigInt       @id @default(autoincrement()) @map("person_id")
  personUuid         String       @unique(map: "uq_person_master_uuid") @default(uuid()) @map("person_uuid") @db.Uuid
  recordStatus       RecordStatus @default(ACTIVE) @map("record_status")
  mergedIntoPersonId BigInt?      @map("merged_into_person_id")
  createdByUserUuid  String?      @map("created_by_user_uuid") @db.Uuid // UAM external
  createdAt          DateTime     @default(now()) @map("created_at")
  updatedAt          DateTime     @updatedAt @map("updated_at")

  mergedInto        PersonMaster?  @relation("MergedInto", fields: [mergedIntoPersonId], references: [personId], onDelete: SetNull)
  mergedFrom        PersonMaster[] @relation("MergedInto")
  profile           PersonProfile?
  names             PersonNameRegistry[]
  attributeClaims   PersonAttributeClaim[]
  masterDataMapping PersonMasterdataMapping[]
  fromRelationships RelationshipRegistry[] @relation("FromPerson")
  toRelationships   RelationshipRegistry[] @relation("ToPerson")
  assertionsSubject RelationshipAssertion[] @relation("SubjectPerson")
  assertionsObject  RelationshipAssertion[] @relation("ObjectPerson")
  familyGroupMemberships FamilyGroupMember[]
  submissions       UserSubmission[]

  @@map("person_master")
}

model PersonProfile {
  personId         BigInt   @id @map("person_id")
  displayName      String?  @map("display_name")
  genderCode       String?  @map("gender_code")
  dateOfBirth      DateTime? @db.Date @map("date_of_birth")
  dobPrecision     String?  @map("dob_precision")
  dateOfDeath      DateTime? @db.Date @map("date_of_death")
  dodPrecision     String?  @map("dod_precision")
  birthLocationId  BigInt?  @map("birth_location_id")
  deathLocationId  BigInt?  @map("death_location_id")
  email            String?  // access-controlled; never exposed in messaging
  phone            String?  // TEXT, not numeric; access-controlled
  profileData      Json     @default("{}") @map("profile_data") // generated read model; schema_version inside
  schemaVersion    Int      @default(1) @map("schema_version")
  updatedAt        DateTime @updatedAt @map("updated_at")

  person        PersonMaster  @relation(fields: [personId], references: [personId], onDelete: Cascade)
  birthLocation LocationMaster? @relation("BirthLocation", fields: [birthLocationId], references: [locationId])
  deathLocation LocationMaster? @relation("DeathLocation", fields: [deathLocationId], references: [locationId])

  @@map("person_profile")
}

model PersonNameRegistry {
  nameId          BigInt   @id @default(autoincrement()) @map("name_id")
  personId        BigInt   @map("person_id")
  originalName    String   @map("original_name")
  normalizedName  String?  @map("normalized_name")
  givenName       String?  @map("given_name")
  middleName      String?  @map("middle_name")
  familyName      String?  @map("family_name")
  languageCode    String?  @map("language_code")
  scriptCode      String?  @map("script_code")
  phoneticCode    String?  @map("phonetic_code")
  nameType        String?  @map("name_type")
  namingConvention String? @map("naming_convention")
  isPrimary       Boolean  @default(false) @map("is_primary")
  evidenceId      BigInt?  @map("evidence_id")
  createdAt       DateTime @default(now()) @map("created_at")

  person   PersonMaster     @relation(fields: [personId], references: [personId], onDelete: Cascade)
  evidence EvidenceRegistry? @relation(fields: [evidenceId], references: [evidenceId], onDelete: SetNull)

  // one-primary-per-person partial unique via raw SQL
  @@index([personId])
  @@index([normalizedName])
  @@index([phoneticCode])
  @@map("person_name_registry")
}

model PersonAttributeClaim {
  claimId           BigInt   @id @default(autoincrement()) @map("claim_id")
  personId          BigInt   @map("person_id")
  attributeKey      String   @map("attribute_key")
  originalValue     String   @map("original_value") // original user-entered preserved
  normalizedValue   String?  @map("normalized_value")
  valueLanguageCode String?  @map("value_language_code")
  assertedByUserUuid String? @map("asserted_by_user_uuid") @db.Uuid
  sourceSubmissionId BigInt? @map("source_submission_id")
  evidenceId        BigInt?  @map("evidence_id")
  confidenceScore   Float?   @map("confidence_score")
  claimStatus       String   @default("PENDING") @map("claim_status")
  createdAt         DateTime @default(now()) @map("created_at")

  person          PersonMaster      @relation(fields: [personId], references: [personId], onDelete: Cascade)
  sourceSubmission UserSubmission?  @relation(fields: [sourceSubmissionId], references: [submissionId], onDelete: SetNull)
  evidence        EvidenceRegistry? @relation(fields: [evidenceId], references: [evidenceId], onDelete: SetNull)

  @@index([personId, attributeKey])
  @@map("person_attribute_claim")
}

// ===================== RELATIONSHIPS =====================

model RelationshipRegistry {
  relationshipId      BigInt               @id @default(autoincrement()) @map("relationship_id")
  relationshipUuid    String               @unique(map: "uq_relationship_uuid") @default(uuid()) @map("relationship_uuid") @db.Uuid
  fromPersonId        BigInt               @map("from_person_id")
  toPersonId          BigInt               @map("to_person_id")
  relationshipType    RelationshipType     @map("relationship_type")
  relationshipCategory RelationshipCategory @default(UNKNOWN) @map("relationship_category")
  verificationStatus  VerificationStatus   @default(PENDING) @map("verification_status")
  confidenceScore     Float?               @map("confidence_score")
  isUserConfirmed     Boolean              @default(false) @map("is_user_confirmed")
  validFrom           DateTime?            @db.Date @map("valid_from")
  validTo             DateTime?            @db.Date @map("valid_to")
  relationshipDetails Json                 @default("{}") @map("relationship_details") // spouse/marriage details; read-model source
  createdByUserUuid   String?              @map("created_by_user_uuid") @db.Uuid
  createdAt           DateTime             @default(now()) @map("created_at")
  updatedAt           DateTime             @updatedAt @map("updated_at")

  fromPerson PersonMaster @relation("FromPerson", fields: [fromPersonId], references: [personId])
  toPerson   PersonMaster @relation("ToPerson", fields: [toPersonId], references: [personId])
  evidence   RelationshipEvidence[]

  // CHECK (from<>to); symmetric canonical ordering + no-reverse-duplicate via raw SQL partial unique index
  @@index([fromPersonId, relationshipType])
  @@index([toPersonId, relationshipType])
  @@index([verificationStatus])
  @@map("relationship_registry")
}

model RelationshipAssertion {
  assertionId        BigInt   @id @default(autoincrement()) @map("assertion_id")
  subjectPersonId    BigInt   @map("subject_person_id")
  objectPersonId     BigInt?  @map("object_person_id") // nullable: unresolved/unknown identity
  relationshipType   String   @map("relationship_type")
  relationshipCategory String? @map("relationship_category")
  assertedByUserUuid String?  @map("asserted_by_user_uuid") @db.Uuid
  sourceSubmissionId BigInt?  @map("source_submission_id")
  assertionDetails   Json     @default("{}") @map("assertion_details") // original names retained
  evidenceId         BigInt?  @map("evidence_id")
  confidenceScore    Float?   @map("confidence_score")
  reviewStatus       String   @default("PENDING") @map("review_status")
  createdAt          DateTime @default(now()) @map("created_at")

  subjectPerson    PersonMaster      @relation("SubjectPerson", fields: [subjectPersonId], references: [personId])
  objectPerson     PersonMaster?     @relation("ObjectPerson", fields: [objectPersonId], references: [personId], onDelete: SetNull)
  sourceSubmission UserSubmission?   @relation(fields: [sourceSubmissionId], references: [submissionId], onDelete: SetNull)
  evidence         EvidenceRegistry? @relation(fields: [evidenceId], references: [evidenceId], onDelete: SetNull)
  relationshipEvidence RelationshipEvidence[]

  @@index([subjectPersonId])
  @@index([objectPersonId])
  @@map("relationship_assertion")
}

model RelationshipEvidence {
  relationshipEvidenceId BigInt   @id @default(autoincrement()) @map("relationship_evidence_id")
  relationshipId         BigInt?  @map("relationship_id")
  assertionId            BigInt?  @map("assertion_id")
  evidenceId             BigInt   @map("evidence_id")
  createdAt              DateTime @default(now()) @map("created_at")

  relationship RelationshipRegistry?  @relation(fields: [relationshipId], references: [relationshipId], onDelete: Cascade)
  assertion    RelationshipAssertion? @relation(fields: [assertionId], references: [assertionId], onDelete: Cascade)
  evidence     EvidenceRegistry       @relation(fields: [evidenceId], references: [evidenceId], onDelete: Cascade)

  @@map("relationship_evidence")
}

// ===================== IDENTITY RESOLUTION =====================

model IdentityResolution {
  resolutionId     BigInt   @id @default(autoincrement()) @map("resolution_id")
  sourcePersonId   BigInt   @map("source_person_id")
  candidatePersonId BigInt  @map("candidate_person_id")
  matchScore       Float    @map("match_score")
  matchingMethod   String   @map("matching_method")
  matchingFeatures Json     @default("{}") @map("matching_features")
  modelVersion     String?  @map("model_version")
  status           String   @default("PENDING")
  reviewerUserUuid String?  @map("reviewer_user_uuid") @db.Uuid
  reviewedAt       DateTime? @map("reviewed_at")
  createdAt        DateTime @default(now()) @map("created_at")

  // CHECK source<>candidate; unique unordered pair partial; score never auto-merges (app-enforced)
  @@index([sourcePersonId])
  @@index([candidatePersonId])
  @@map("identity_resolution")
}

model IdentityMergeAudit {
  mergeId          BigInt   @id @default(autoincrement()) @map("merge_id")
  sourcePersonId   BigInt   @map("source_person_id")
  targetPersonId   BigInt   @map("target_person_id")
  mergedByUserUuid String   @map("merged_by_user_uuid") @db.Uuid
  reviewReference  String?  @map("review_reference")
  matchScore       Float?   @map("match_score")
  details          Json     @default("{}")
  createdAt        DateTime @default(now()) @map("created_at")
  // immutable append-only (append-only trigger + no update/delete policy)
  @@map("identity_merge_audit")
}

// ===================== FAMILY GROUPS =====================

model FamilyGroup {
  familyGroupId     BigInt   @id @default(autoincrement()) @map("family_group_id")
  familyGroupUuid   String   @unique(map: "uq_family_group_uuid") @default(uuid()) @map("family_group_uuid") @db.Uuid
  name              String
  description       String?
  createdByUserUuid String   @map("created_by_user_uuid") @db.Uuid
  status            String   @default("ACTIVE")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  members     FamilyGroupMember[]
  invitations FamilyGroupInvitation[]
  submissions UserSubmission[]

  @@map("family_group")
}

model FamilyGroupMember {
  memberId       BigInt   @id @default(autoincrement()) @map("member_id")
  familyGroupId  BigInt   @map("family_group_id")
  userUuid       String?  @map("user_uuid") @db.Uuid // UAM external
  personId       BigInt?  @map("person_id")
  membershipRole String   @default("VIEWER") @map("membership_role") // separate from platform roles
  status         String   @default("ACTIVE")
  joinedAt       DateTime @default(now()) @map("joined_at")
  leftAt         DateTime? @map("left_at")

  familyGroup FamilyGroup  @relation(fields: [familyGroupId], references: [familyGroupId], onDelete: Cascade)
  person      PersonMaster? @relation(fields: [personId], references: [personId], onDelete: SetNull)

  @@index([familyGroupId])
  @@index([userUuid])
  @@map("family_group_member")
}

model FamilyGroupInvitation {
  invitationId     BigInt    @id @default(autoincrement()) @map("invitation_id")
  familyGroupId    BigInt    @map("family_group_id")
  invitedUserUuid  String?   @map("invited_user_uuid") @db.Uuid
  invitedEmail     String?   @map("invited_email") // access-controlled; not in notification previews
  invitedByUserUuid String   @map("invited_by_user_uuid") @db.Uuid
  tokenHash        String    @map("token_hash")
  status           String    @default("PENDING")
  createdAt        DateTime  @default(now()) @map("created_at")
  respondedAt      DateTime? @map("responded_at")
  expiresAt        DateTime? @map("expires_at")

  familyGroup FamilyGroup @relation(fields: [familyGroupId], references: [familyGroupId], onDelete: Cascade)

  @@map("family_group_invitation")
}

// ===================== SUBMISSIONS =====================

model UserSubmission {
  submissionId     BigInt           @id @default(autoincrement()) @map("submission_id")
  submissionUuid   String           @unique(map: "uq_user_submission_uuid") @default(uuid()) @map("submission_uuid") @db.Uuid
  submitterUserUuid String          @map("submitter_user_uuid") @db.Uuid // UAM external
  familyGroupId    BigInt?          @map("family_group_id")
  submissionType   String           @map("submission_type")
  submissionStatus SubmissionStatus @default(DRAFT) @map("submission_status")
  personId         BigInt?          @map("person_id")
  originalPayload  Json             @default("{}") @map("original_payload") // preserve original submission
  originalParagraph String?         @map("original_paragraph") // AI original preserved
  proposedChanges  Json             @default("{}") @map("proposed_changes")
  source           SubmissionSource @default(MANUAL)
  createdAt        DateTime         @default(now()) @map("created_at")
  submittedAt      DateTime?        @map("submitted_at")
  updatedAt        DateTime         @updatedAt @map("updated_at")

  familyGroup      FamilyGroup?      @relation(fields: [familyGroupId], references: [familyGroupId], onDelete: SetNull)
  person           PersonMaster?     @relation(fields: [personId], references: [personId], onDelete: SetNull)
  changeSets       SubmissionChangeSet[]
  reviews          SubmissionReview[]
  comments         SubmissionComment[]
  statusHistory    SubmissionStatusHistory[]
  attributeClaims  PersonAttributeClaim[]
  assertions       RelationshipAssertion[]

  @@index([submitterUserUuid])
  @@index([submissionStatus])
  @@map("user_submission")
}

model SubmissionChangeSet {
  changeId    BigInt    @id @default(autoincrement()) @map("change_id")
  submissionId BigInt   @map("submission_id")
  entityType  String    @map("entity_type")
  entityUuid  String?   @map("entity_uuid") @db.Uuid
  fieldName   String    @map("field_name")
  oldValue    Json?     @map("old_value")
  newValue    Json?     @map("new_value")
  appliedAt   DateTime? @map("applied_at")
  createdAt   DateTime  @default(now()) @map("created_at")

  submission UserSubmission @relation(fields: [submissionId], references: [submissionId], onDelete: Cascade)

  @@index([submissionId])
  @@map("submission_change_set")
}

model SubmissionReview {
  reviewId       BigInt         @id @default(autoincrement()) @map("review_id")
  submissionId   BigInt         @map("submission_id")
  reviewerUserUuid String       @map("reviewer_user_uuid") @db.Uuid // Admin/SA only; never own
  decision       ReviewDecision
  reason         String?        // mandatory on reject (app + CHECK for reject)
  internalComment String?       @map("internal_comment")
  createdAt      DateTime       @default(now()) @map("created_at")

  submission UserSubmission @relation(fields: [submissionId], references: [submissionId], onDelete: Cascade)

  @@index([submissionId])
  @@map("submission_review")
}

model SubmissionComment {
  commentId    BigInt            @id @default(autoincrement()) @map("comment_id")
  submissionId BigInt            @map("submission_id")
  authorUserUuid String          @map("author_user_uuid") @db.Uuid
  visibility   CommentVisibility @default(INTERNAL)
  body         String
  createdAt    DateTime          @default(now()) @map("created_at")

  submission UserSubmission @relation(fields: [submissionId], references: [submissionId], onDelete: Cascade)

  @@index([submissionId])
  @@map("submission_comment")
}

model SubmissionStatusHistory {
  historyId       BigInt           @id @default(autoincrement()) @map("history_id")
  submissionId    BigInt           @map("submission_id")
  fromStatus      SubmissionStatus? @map("from_status")
  toStatus        SubmissionStatus  @map("to_status")
  changedByUserUuid String         @map("changed_by_user_uuid") @db.Uuid
  reason          String?
  createdAt       DateTime         @default(now()) @map("created_at")

  submission UserSubmission @relation(fields: [submissionId], references: [submissionId], onDelete: Cascade)

  @@index([submissionId])
  @@map("submission_status_history")
}

// ===================== MASTER DATA =====================

model MasterdataCategory {
  categoryId     BigInt   @id @default(autoincrement()) @map("category_id")
  code           String   @unique(map: "uq_masterdata_category_code")
  name           String
  description    String?
  isConfigurable Boolean  @default(true) @map("is_configurable")
  createdAt      DateTime @default(now()) @map("created_at")

  values MasterdataValue[]

  @@map("masterdata_category")
}

model MasterdataValue {
  valueId                    BigInt                 @id @default(autoincrement()) @map("value_id")
  categoryId                 BigInt                 @map("category_id")
  code                       String
  displayName                String                 @map("display_name")
  normalizedName             String?                @map("normalized_name")
  alternateSpellings         Json                   @default("[]") @map("alternate_spellings")
  languageCode               String?                @map("language_code")
  description                String?
  associatedCommunityValueId BigInt?                @map("associated_community_value_id")
  sourceNotes                String?                @map("source_notes")
  proposalStatus             MasterDataProposalStatus @default(PENDING_APPROVAL) @map("proposal_status") // proposed not auto-published
  proposedByUserUuid         String?                @map("proposed_by_user_uuid") @db.Uuid
  reviewedByUserUuid         String?                @map("reviewed_by_user_uuid") @db.Uuid
  mappedToValueId            BigInt?                @map("mapped_to_value_id")
  createdAt                  DateTime               @default(now()) @map("created_at")
  updatedAt                  DateTime               @updatedAt @map("updated_at")
  reviewedAt    DateTime? @map("reviewed_at")
  reviewReason  String?   @map("review_reason")

  category            MasterdataCategory  @relation(fields: [categoryId], references: [categoryId], onDelete: Cascade)
  associatedCommunity MasterdataValue?    @relation("Community", fields: [associatedCommunityValueId], references: [valueId], onDelete: SetNull)
  communityChildren   MasterdataValue[]   @relation("Community")
  mappedTo            MasterdataValue?    @relation("MappedTo", fields: [mappedToValueId], references: [valueId], onDelete: SetNull)
  mappedFrom          MasterdataValue[]   @relation("MappedTo")
  personMappings      PersonMasterdataMapping[]

  @@unique([categoryId, code], map: "uq_masterdata_value_category_code")
  @@index([normalizedName])
  @@index([proposalStatus])
  @@map("masterdata_value")
}

model PersonMasterdataMapping {
  mappingId     BigInt   @id @default(autoincrement()) @map("mapping_id")
  personId      BigInt   @map("person_id")
  valueId       BigInt   @map("value_id")
  attribute     String?
  originalValue String?  @map("original_value") // original retained
  source        String?
  createdAt     DateTime @default(now()) @map("created_at")

  person PersonMaster    @relation(fields: [personId], references: [personId], onDelete: Cascade)
  value  MasterdataValue @relation(fields: [valueId], references: [valueId], onDelete: Cascade)

  @@index([personId])
  @@index([valueId])
  @@map("person_masterdata_mapping")
}

model LocationMaster {
  locationId          BigInt   @id @default(autoincrement()) @map("location_id")
  locationUuid        String   @unique(map: "uq_location_uuid") @default(uuid()) @map("location_uuid") @db.Uuid
  parentLocationId    BigInt?  @map("parent_location_id")
  locationType        String?  @map("location_type")
  name                String
  normalizedName      String?  @map("normalized_name")
  languageCode        String?  @map("language_code")
  code                String?
  countryCode         String?  @map("country_code")
  administrativeLevel String?  @map("administrative_level")
  isCanonical         Boolean  @default(true) @map("is_canonical")
  createdAt           DateTime @default(now()) @map("created_at")

  parent   LocationMaster?  @relation("LocationTree", fields: [parentLocationId], references: [locationId], onDelete: SetNull)
  children LocationMaster[] @relation("LocationTree")

  birthProfiles PersonProfile[] @relation("BirthLocation")
  deathProfiles PersonProfile[] @relation("DeathLocation")

  @@index([parentLocationId])
  @@index([normalizedName])
  @@map("location_master")
}

// ===================== EVIDENCE =====================

model EvidenceRegistry {
  evidenceId          BigInt            @id @default(autoincrement()) @map("evidence_id")
  evidenceUuid        String            @unique(map: "uq_evidence_uuid") @default(uuid()) @map("evidence_uuid") @db.Uuid
  sourceType          EvidenceSourceType @map("source_type")
  description         String?
  storageKey          String?           @map("storage_key")
  bucketName          String?           @map("bucket_name")
  languageCode        String?           @map("language_code")
  contributorUserUuid String?           @map("contributor_user_uuid") @db.Uuid
  sourceDate          DateTime?         @db.Date @map("source_date")
  confidenceScore     Float?            @map("confidence_score")
  reviewStatus        String            @default("PENDING") @map("review_status")
  associatedEntityType String?          @map("associated_entity_type")
  associatedEntityUuid String?          @map("associated_entity_uuid") @db.Uuid // polymorphic; no FK
  createdAt           DateTime          @default(now()) @map("created_at")

  names                PersonNameRegistry[]
  attributeClaims      PersonAttributeClaim[]
  assertions           RelationshipAssertion[]
  relationshipEvidence RelationshipEvidence[]

  @@map("evidence_registry")
}

// ===================== IMPORTS =====================

model ImportJob {
  importJobId        BigInt         @id @default(autoincrement()) @map("import_job_id")
  importUuid         String         @unique(map: "uq_import_uuid") @default(uuid()) @map("import_uuid") @db.Uuid
  requestedByUserUuid String        @map("requested_by_user_uuid") @db.Uuid
  jobType            ImportJobType  @default(USER_IMPORT) @map("job_type")
  mode               ImportMode     @default(PENDING_SUBMISSIONS)
  status             ImportJobStatus @default(PENDING)
  originalFilename   String         @map("original_filename")
  storageKey         String?        @map("storage_key") // original file preserved in private storage
  fileFormat         String         @map("file_format")
  fileSizeBytes      BigInt?        @map("file_size_bytes")
  rowCount           Int            @default(0) @map("row_count")
  processedCount     Int            @default(0) @map("processed_count")
  errorCount         Int            @default(0) @map("error_count")
  idempotencyKey     String         @unique(map: "uq_import_idempotency_key") @map("idempotency_key") // no dup on retry/re-upload
  source             String?
  sourceAuthority    String?        @map("source_authority") // APPROVED_DIRECT records admin+source+authority+reason
  reason             String?
  approvingAdminUserUuid String?    @map("approving_admin_user_uuid") @db.Uuid
  createdAt          DateTime       @default(now()) @map("created_at")
  startedAt          DateTime?      @map("started_at")
  completedAt        DateTime?      @map("completed_at")

  rows   ImportJobRow[]
  errors ImportErrorLog[]

  @@map("import_job")
}

model ImportJobRow {
  rowId            BigInt         @id @default(autoincrement()) @map("row_id")
  importJobId      BigInt         @map("import_job_id")
  rowNumber        Int            @map("row_number")
  externalReference String?       @map("external_reference") // stable row ref
  rawData          Json           @default("{}") @map("raw_data") // original retained; nothing silently discarded
  status           ImportRowStatus @default(PENDING)
  duplicatePersonId BigInt?       @map("duplicate_person_id")
  createdAt        DateTime       @default(now()) @map("created_at")
  processedAt      DateTime?      @map("processed_at")

  importJob ImportJob @relation(fields: [importJobId], references: [importJobId], onDelete: Cascade)
  errors    ImportErrorLog[]

  @@unique([importJobId, rowNumber], map: "uq_import_row")
  @@index([importJobId])
  @@map("import_job_row")
}

model ImportErrorLog {
  errorId    BigInt   @id @default(autoincrement()) @map("error_id")
  importJobId BigInt  @map("import_job_id")
  rowId      BigInt?  @map("row_id")
  errorCode  String   @map("error_code")
  message    String
  fieldName  String?  @map("field_name")
  createdAt  DateTime @default(now()) @map("created_at")

  importJob ImportJob    @relation(fields: [importJobId], references: [importJobId], onDelete: Cascade)
  row       ImportJobRow? @relation(fields: [rowId], references: [rowId], onDelete: Cascade)

  @@index([importJobId])
  @@map("import_error_log")
}

// ===================== NOTIFICATIONS & DISCOVERY =====================

model NotificationRegistry {
  notificationId     BigInt             @id @default(autoincrement()) @map("notification_id")
  notificationUuid   String             @unique(map: "uq_notification_uuid") @default(uuid()) @map("notification_uuid") @db.Uuid
  recipientUserUuid  String             @map("recipient_user_uuid") @db.Uuid // UAM external; recipient-only
  category           NotificationCategory
  eventType          String             @map("event_type")
  title              String
  message            String             // safe preview; no masked PII / unauthorized info
  relatedEntityType  String?            @map("related_entity_type")
  relatedEntityUuid  String?            @map("related_entity_uuid") @db.Uuid
  actionUrlOrRoute   String?            @map("action_url_or_route")
  informationStatus  InformationStatus  @default(VERIFIED) @map("information_status")
  readAt             DateTime?          @map("read_at")
  archivedAt         DateTime?          @map("archived_at")
  createdAt          DateTime           @default(now()) @map("created_at")

  deliveries       NotificationDelivery[]
  discoveryLinks   DiscoveryRecipient[]

  @@index([recipientUserUuid, readAt])
  @@index([recipientUserUuid, createdAt])
  @@index([category])
  @@map("notification_registry")
}

model NotificationEvent {
  eventId        BigInt                @id @default(autoincrement()) @map("event_id")
  eventUuid      String                @unique(map: "uq_notification_event_uuid") @default(uuid()) @map("event_uuid") @db.Uuid
  eventType      String                @map("event_type")
  sourceModule   String                @map("source_module")
  sourceEntityUuid String?             @map("source_entity_uuid") @db.Uuid
  idempotencyKey String                @unique(map: "uq_notification_event_idempotency") @map("idempotency_key") // idempotent consumers; no dup
  payload        Json                  @default("{}")
  processingStatus EventProcessingStatus @default(PENDING) @map("processing_status")
  createdAt      DateTime              @default(now()) @map("created_at")
  processedAt    DateTime?             @map("processed_at")
  // transactional outbox; written in same txn; fired after commit; consumers idempotent
  @@index([processingStatus])
  @@map("notification_event")
}

model NotificationDelivery {
  deliveryId       BigInt         @id @default(autoincrement()) @map("delivery_id")
  notificationId   BigInt         @map("notification_id")
  channel          DeliveryChannel
  deliveryStatus   DeliveryStatus @default(PENDING) @map("delivery_status")
  attemptCount     Int            @default(0) @map("attempt_count")
  providerReference String?       @map("provider_reference")
  lastErrorCode    String?        @map("last_error_code")
  createdAt        DateTime       @default(now()) @map("created_at")
  deliveredAt      DateTime?      @map("delivered_at")

  notification NotificationRegistry @relation(fields: [notificationId], references: [notificationId], onDelete: Cascade)

  @@index([notificationId])
  @@index([deliveryStatus])
  @@map("notification_delivery")
}

model DiscoveryEvent {
  discoveryId           BigInt   @id @default(autoincrement()) @map("discovery_id")
  eventUuid             String   @unique(map: "uq_discovery_event_uuid") @default(uuid()) @map("event_uuid") @db.Uuid
  discoveryType         String   @map("discovery_type")
  relatedPersonUuid     String?  @map("related_person_uuid") @db.Uuid
  relatedRelationshipUuid String? @map("related_relationship_uuid") @db.Uuid
  verificationStatus    String   @map("verification_status") // verified vs pending vs possible match vs AI
  sourceEventUuid       String?  @map("source_event_uuid") @db.Uuid
  createdAt             DateTime @default(now()) @map("created_at")

  recipients DiscoveryRecipient[]

  @@map("discovery_event")
}

model DiscoveryRecipient {
  discoveryRecipientId BigInt   @id @default(autoincrement()) @map("discovery_recipient_id")
  discoveryId          BigInt   @map("discovery_id")
  recipientUserUuid    String   @map("recipient_user_uuid") @db.Uuid
  notificationId       BigInt?  @map("notification_id")
  accessCheckedAt      DateTime? @map("access_checked_at") // access + prefs checked; no dup; notify only authorized
  createdAt            DateTime @default(now()) @map("created_at")

  discovery    DiscoveryEvent      @relation(fields: [discoveryId], references: [discoveryId], onDelete: Cascade)
  notification NotificationRegistry? @relation(fields: [notificationId], references: [notificationId], onDelete: SetNull)

  @@unique([discoveryId, recipientUserUuid], map: "uq_discovery_recipient")
  @@map("discovery_recipient")
}

// ===================== MESSAGING (PRD §20; NOT E2EE) =====================

model MessageConversation {
  conversationId   BigInt   @id @default(autoincrement()) @map("conversation_id")
  conversationUuid String   @unique(map: "uq_conversation_uuid") @default(uuid()) @map("conversation_uuid") @db.Uuid
  conversationType String   @default("DIRECT") @map("conversation_type")
  createdAt        DateTime @default(now()) @map("created_at")
  updatedAt        DateTime @updatedAt @map("updated_at")
  status           String   @default("ACTIVE")

  participants MessageParticipant[]
  messages     MessageRegistry[]
  reports      MessageReport[]

  @@map("message_conversation")
}

model MessageParticipant {
  participantId    BigInt    @id @default(autoincrement()) @map("participant_id")
  conversationId   BigInt    @map("conversation_id")
  userUuid         String    @map("user_uuid") @db.Uuid // UAM external; no credentials
  displayAlias     String    @map("display_alias") // masked/system alias; no email/phone/login
  joinedAt         DateTime  @default(now()) @map("joined_at")
  lastReadAt       DateTime? @map("last_read_at")
  isMuted          Boolean   @default(false) @map("is_muted")
  isArchived       Boolean   @default(false) @map("is_archived")
  inboxDeletedAt   DateTime? @map("inbox_deleted_at") // delete-from-own-inbox; not delete other's/moderation

  conversation MessageConversation @relation(fields: [conversationId], references: [conversationId], onDelete: Cascade)

  @@unique([conversationId, userUuid], map: "uq_participant")
  @@index([userUuid])
  @@map("message_participant")
}

model MessageRequest {
  requestId       BigInt             @id @default(autoincrement()) @map("request_id")
  senderUserUuid  String             @map("sender_user_uuid") @db.Uuid
  recipientUserUuid String           @map("recipient_user_uuid") @db.Uuid
  initialMessage  String             @map("initial_message") // sanitized; not in ordinary audit
  status          MessageRequestStatus @default(PENDING)
  createdAt       DateTime           @default(now()) @map("created_at")
  reviewedAt      DateTime?          @map("reviewed_at")
  // anti-spam limits; blocked prevented; checked before accepting
  @@index([recipientUserUuid, status])
  @@index([senderUserUuid])
  @@map("message_request")
}

model MessageRegistry {
  messageId      BigInt    @id @default(autoincrement()) @map("message_id")
  messageUuid    String    @unique(map: "uq_message_uuid") @default(uuid()) @map("message_uuid") @db.Uuid
  conversationId BigInt    @map("conversation_id")
  senderUserUuid String    @map("sender_user_uuid") @db.Uuid
  messageType    String    @default("TEXT") @map("message_type")
  messageContent String    @map("message_content") // sanitized; participant-only; NOT in ordinary audit logs
  createdAt      DateTime  @default(now()) @map("created_at")
  editedAt       DateTime? @map("edited_at")
  deletedAt      DateTime? @map("deleted_at")
  deliveryStatus String    @default("SENT") @map("delivery_status")

  conversation MessageConversation @relation(fields: [conversationId], references: [conversationId], onDelete: Cascade)
  reports      MessageReport[]

  @@index([conversationId, createdAt])
  @@map("message_registry")
}

model UserBlockRegistry {
  blockId         BigInt   @id @default(autoincrement()) @map("block_id")
  blockerUserUuid String   @map("blocker_user_uuid") @db.Uuid
  blockedUserUuid String   @map("blocked_user_uuid") @db.Uuid
  createdAt       DateTime @default(now()) @map("created_at")
  // backend + RLS enforce on every path; no bypass; audit
  @@unique([blockerUserUuid, blockedUserUuid], map: "uq_block_pair")
  @@map("user_block_registry")
}

model MessageReport {
  reportId        BigInt    @id @default(autoincrement()) @map("report_id")
  reporterUserUuid String   @map("reporter_user_uuid") @db.Uuid
  reportedUserUuid String   @map("reported_user_uuid") @db.Uuid
  conversationId  BigInt?   @map("conversation_id")
  messageId       BigInt?   @map("message_id")
  reportCategory  String    @map("report_category")
  description     String?
  status          String    @default("OPEN")
  assignedTo      String?   @map("assigned_to") @db.Uuid
  createdAt       DateTime  @default(now()) @map("created_at")
  resolvedAt      DateTime? @map("resolved_at")

  conversation MessageConversation? @relation(fields: [conversationId], references: [conversationId], onDelete: SetNull)
  message      MessageRegistry?     @relation(fields: [messageId], references: [messageId], onDelete: SetNull)

  @@index([status])
  @@map("message_report")
}

model MessageAuditLog {
  auditId       BigInt   @id @default(autoincrement()) @map("audit_id")
  actorUserUuid String   @map("actor_user_uuid") @db.Uuid
  conversationId BigInt? @map("conversation_id")
  messageId     BigInt?  @map("message_id")
  action        String
  timestamp     DateTime @default(now())
  metadata      Json     @default("{}") // NO message content; moderation access+actions; append-only
  @@index([conversationId])
  @@index([timestamp])
  @@map("message_audit_logs")
}

// ===================== AUDIT (append-only) =====================

model VvftAuditLog {
  auditId       BigInt    @id @default(autoincrement()) @map("audit_id")
  actorUserUuid String?   @map("actor_user_uuid") @db.Uuid
  actorRole     String?   @map("actor_role")
  action        String
  module        String
  entityType    String    @map("entity_type")
  entityUuid    String?   @map("entity_uuid") @db.Uuid
  oldValues     Json?     @map("old_values") // redacted; no secrets/message content
  newValues     Json?     @map("new_values")
  requestId     String?   @map("request_id")
  sourceIp      String?   @map("source_ip")
  userAgent     String?   @map("user_agent")
  reason        String?
  timestamp     DateTime  @default(now())
  resultStatus  AuditResultStatus @default(SUCCESS) @map("result_status")

  @@index([actorUserUuid])
  @@index([entityType, entityUuid])
  @@index([timestamp])
  @@index([module])
  @@map("vvft_audit_logs")
}





// =============================================================
// Vatavriksha (VVFT) — UAM (User Access Management) Prisma schema
// Supabase PostgreSQL project: vvft-uam
// PRD §6.1, §6.3, §6.4, §7, §26. Versioned migrations in ./migrations
//
// Supabase Auth's managed `auth.users` is NOT modeled or managed here.
// Use the Supabase Auth user UUID as external identity (`user_uuid`).
// Cross-project references to VVFT are stable UUIDs; no cross-DB FKs.
// RLS policies are appended as raw SQL in migrations (Prisma can't emit them).
// =============================================================

generator client {
  provider = "prisma-client-js"
  output   = "../../backend/generated/uam-client"
}

datasource db {
  provider  = "postgresql"
  url       = env("UAM_DATABASE_URL") // pooled runtime connection
  directUrl = env("UAM_DIRECT_URL")   // direct connection for `prisma migrate`
}

// ---------- enums ----------

enum AccountStatus {
  PENDING_VERIFICATION
  ACTIVE
  SUSPENDED
  DEACTIVATED
  LOCKED
}

enum PlatformRoleCode {
  SUPER_ADMIN
  ADMIN
  SUPPORT
  USER
}

enum LoginMethod {
  PASSWORD
  USERNAME_PASSWORD
  EMAIL_PASSWORD
  GOOGLE_OAUTH
  TOTP
  RECOVERY_CODE
}

enum LoginResult {
  SUCCESS
  FAILURE
}

enum MfaType {
  TOTP
}

enum AuditResultStatus {
  SUCCESS
  FAILURE
  DENIED
}

// ---------- user profile ----------

model UserProfile {
  userUuid          String        @id @map("user_uuid") @db.Uuid // Supabase Auth user UUID (external)
  username          String        @unique(map: "uq_user_profiles_username") // case-insensitive uniqueness enforced in app + raw SQL (citext/lower index)
  email             String        @unique(map: "uq_user_profiles_email")    // mirror; authoritative in Supabase Auth; never exposed cross-module
  fullName          String        @map("full_name")
  mobileNumber      String?       @map("mobile_number") // TEXT, not numeric; access-controlled
  accountStatus     AccountStatus @default(ACTIVE) @map("account_status")
  termsAcceptedAt   DateTime?     @map("terms_accepted_at")
  privacyConsentAt  DateTime?     @map("privacy_consent_at")
  lastLoginAt       DateTime?     @map("last_login_at")
  profileData       Json          @default("{}") @map("profile_data")
  createdAt         DateTime      @default(now()) @map("created_at")
  updatedAt         DateTime      @updatedAt @map("updated_at")

  roleAssignments   UserRoleAssignment[]
  sessions          UserSession[]
  mfaSettings       UserMfaSetting[]
  mfaRecoveryCodes  UserMfaRecoveryCode[]
  loginHistory      UserLoginHistory[]
  notificationPrefs UserNotificationPreferences?

  @@map("user_profiles")
}

// ---------- RBAC ----------

model RoleMaster {
  roleId      BigInt   @id @default(autoincrement()) @map("role_id")
  roleCode    String   @unique(map: "uq_role_master_code") @map("role_code")
  roleName    String   @map("role_name")
  description String?
  isSystem    Boolean  @default(true) @map("is_system")
  createdAt   DateTime @default(now()) @map("created_at")

  rolePermissions RolePermission[]
  assignments     UserRoleAssignment[]

  @@map("role_master")
}

model PermissionMaster {
  permissionId   BigInt   @id @default(autoincrement()) @map("permission_id")
  permissionCode String   @unique(map: "uq_permission_master_code") @map("permission_code")
  module         String
  action         String
  description    String?
  createdAt      DateTime @default(now()) @map("created_at")

  rolePermissions RolePermission[]

  @@map("permission_master")
}

model RolePermission {
  rolePermissionId BigInt @id @default(autoincrement()) @map("role_permission_id")
  roleId           BigInt @map("role_id")
  permissionId     BigInt @map("permission_id")

  role       RoleMaster       @relation(fields: [roleId], references: [roleId], onDelete: Cascade)
  permission PermissionMaster @relation(fields: [permissionId], references: [permissionId], onDelete: Cascade)

  @@unique([roleId, permissionId], map: "uq_role_permissions")
  @@map("role_permissions")
}

model UserRoleAssignment {
  assignmentId        BigInt    @id @default(autoincrement()) @map("assignment_id")
  userUuid            String    @map("user_uuid") @db.Uuid
  roleId              BigInt    @map("role_id")
  assignedByUserUuid  String?   @map("assigned_by_user_uuid") @db.Uuid // soft ref to user; SUPER_ADMIN-only assignment enforced server-side
  assignedAt          DateTime  @default(now()) @map("assigned_at")
  revokedAt           DateTime? @map("revoked_at")
  isActive            Boolean   @default(true) @map("is_active")

  user UserProfile @relation(fields: [userUuid], references: [userUuid], onDelete: Cascade)
  role RoleMaster  @relation(fields: [roleId], references: [roleId])

  // active-role uniqueness via raw SQL partial unique index (see migrations)
  @@index([userUuid])
  @@index([roleId])
  @@map("user_role_assignments")
}

// ---------- sessions ----------

model UserSession {
  sessionId       BigInt    @id @default(autoincrement()) @map("session_id")
  userUuid        String    @map("user_uuid") @db.Uuid
  sessionTokenHash String   @map("session_token_hash") // hashed; never stored/returned in clear
  ipAddress       String?   @map("ip_address")
  userAgent       String?   @map("user_agent")
  createdAt       DateTime  @default(now()) @map("created_at")
  lastSeenAt      DateTime? @map("last_seen_at")
  expiresAt       DateTime? @map("expires_at")
  revokedAt       DateTime? @map("revoked_at")
  revokedReason   String?   @map("revoked_reason")

  user UserProfile @relation(fields: [userUuid], references: [userUuid], onDelete: Cascade)

  @@index([userUuid])
  @@index([expiresAt])
  @@map("user_sessions")
}

// ---------- TOTP MFA (dedicated authenticator; PRD §6.4) ----------

model UserMfaSetting {
  settingId          BigInt    @id @default(autoincrement()) @map("setting_id")
  userUuid           String    @unique(map: "uq_user_mfa_user") @map("user_uuid") @db.Uuid
  mfaType            MfaType   @default(TOTP) @map("mfa_type")
  isEnabled          Boolean   @default(false) @map("is_enabled")
  enrolledAt         DateTime? @map("enrolled_at")
  disabledAt         DateTime? @map("disabled_at")
  lastVerifiedAt     DateTime? @map("last_verified_at")
  supabaseFactorId   String?   @map("supabase_factor_id")   // prefer Supabase Auth MFA; reference
  mfaFactorReference String?   @map("mfa_factor_reference")
  secretEncrypted    String?   @map("secret_encrypted")     // encrypted at rest; server key; never returned. Null when Supabase Auth manages TOTP.
  createdAt          DateTime  @default(now()) @map("created_at")
  updatedAt          DateTime  @updatedAt @map("updated_at")

  user UserProfile @relation(fields: [userUuid], references: [userUuid], onDelete: Cascade)

  @@map("user_mfa_settings")
}

model UserMfaRecoveryCode {
  recoveryId BigInt    @id @default(autoincrement()) @map("recovery_id")
  userUuid   String    @map("user_uuid") @db.Uuid
  codeHash   String    @unique(map: "uq_mfa_recovery_code_hash") @map("code_hash") // secure hash; never returned after generation
  createdAt  DateTime  @default(now()) @map("created_at")
  usedAt     DateTime? @map("used_at")
  revokedAt  DateTime? @map("revoked_at")

  user UserProfile @relation(fields: [userUuid], references: [userUuid], onDelete: Cascade)

  @@index([userUuid])
  @@map("user_mfa_recovery_codes")
}

// ---------- login history ----------

model UserLoginHistory {
  loginId             BigInt      @id @default(autoincrement()) @map("login_id")
  userUuid            String?     @map("user_uuid") @db.Uuid // null for unknown-user failures
  attemptedIdentifier String?     @map("attempted_identifier") // masked/hashed; no secrets
  loginMethod         LoginMethod @map("login_method")
  result              LoginResult
  failureReason       String?     @map("failure_reason")
  ipAddress           String?     @map("ip_address")
  userAgent           String?     @map("user_agent")
  createdAt           DateTime    @default(now()) @map("created_at")

  user UserProfile? @relation(fields: [userUuid], references: [userUuid], onDelete: SetNull)

  @@index([userUuid])
  @@index([createdAt])
  @@map("user_login_history")
}

// ---------- password reset audit ----------

model PasswordResetAudit {
  passwordResetAuditId BigInt    @id @default(autoincrement()) @map("password_reset_audit_id")
  userUuid             String?   @map("user_uuid") @db.Uuid
  emailHash            String?   @map("email_hash") // hashed; never reveal email existence
  requestedAt          DateTime  @default(now()) @map("requested_at")
  completedAt          DateTime? @map("completed_at")
  resultStatus         String    @default("REQUESTED") @map("result_status")
  ipAddress            String?   @map("ip_address")
  requestId            String?   @map("request_id")

  @@index([userUuid])
  @@index([requestedAt])
  @@map("password_reset_audit")
}

// ---------- audit (append-only) ----------

model SecurityAuditLog {
  auditId     BigInt    @id @default(autoincrement()) @map("audit_id")
  actorUserUuid String? @map("actor_user_uuid") @db.Uuid
  eventType   String    @map("event_type")
  severity    String    @default("INFO")
  description String?
  metadata    Json      @default("{}") // redacted; no secrets
  requestId   String?   @map("request_id")
  sourceIp    String?   @map("source_ip")
  userAgent   String?   @map("user_agent")
  createdAt   DateTime  @default(now()) @map("created_at")

  @@index([eventType])
  @@index([actorUserUuid])
  @@index([createdAt])
  @@map("security_audit_logs")
}

model UamAuditLog {
  auditId       BigInt    @id @default(autoincrement()) @map("audit_id")
  actorUserUuid String?   @map("actor_user_uuid") @db.Uuid
  actorRole     String?   @map("actor_role")
  action        String
  module        String
  entityType    String    @map("entity_type")
  entityUuid    String?   @map("entity_uuid") @db.Uuid
  oldValues     Json?     @map("old_values") // redacted
  newValues     Json?     @map("new_values") // redacted
  requestId     String?   @map("request_id")
  sourceIp      String?   @map("source_ip")
  userAgent     String?   @map("user_agent")
  reason        String?
  timestamp     DateTime  @default(now())
  resultStatus  AuditResultStatus @default(SUCCESS) @map("result_status")

  @@index([actorUserUuid])
  @@index([entityType, entityUuid])
  @@index([timestamp])
  @@map("uam_audit_logs")
}

// ---------- notification preferences (authoritative; UAM; PRD §19.5/§19.7) ----------

model UserNotificationPreferences {
  preferenceId             BigInt   @id @default(autoincrement()) @map("preference_id")
  userUuid                 String   @unique(map: "uq_notif_prefs_user") @map("user_uuid") @db.Uuid
  familyDiscoveries        Boolean  @default(true) @map("family_discoveries")
  submissionUpdates        Boolean  @default(true) @map("submission_updates")
  familyActivity           Boolean  @default(true) @map("family_activity")
  newMessages              Boolean  @default(true) @map("new_messages")
  emailFamilyDiscoveries   Boolean  @default(false) @map("email_family_discoveries")
  emailSubmissionUpdates   Boolean  @default(true) @map("email_submission_updates")
  emailFamilyActivity      Boolean  @default(false) @map("email_family_activity")
  emailNewMessages         Boolean  @default(true) @map("email_new_messages")
  emailSecurity            Boolean  @default(true) @map("email_security")
  // security_notifications always on; messaging prefs cannot disable essential safety/account notices (enforced server-side)
  preferences              Json     @default("{}")
  updatedAt                DateTime @updatedAt @map("updated_at")

  user UserProfile @relation(fields: [userUuid], references: [userUuid], onDelete: Cascade)

  @@map("user_notification_preferences")
}
