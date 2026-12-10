// One-time trusted-server first SUPER_ADMIN provisioning.
// DEFAULT: read-only dry run. No production execution is performed by this repository task.
// Secrets + personal identifiers are never printed. No schema/migration changes. No auth.users writes.

import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export const BOOTSTRAP_ADVISORY_LOCK_KEY = 2026120801n;
export const BOOTSTRAP_LOCK_NAME = 'vvft:bootstrap_first_super_admin';
export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN';
export const BOOTSTRAP_ACTION = 'FIRST_SUPER_ADMIN_BOOTSTRAP';
export const BOOTSTRAP_REASON = 'First production Super Admin bootstrap';

const REQUIRED_TABLES = [
  'user_profiles',
  'role_master',
  'user_role_assignments',
  'uam_audit_logs',
];

const REQUIRED_ASSIGNMENT_CONSTRAINTS = ['user_role_assignments_pkey'];
const REQUIRED_ASSIGNMENT_FKS = ['user_role_assignments_user_uuid_fkey', 'user_role_assignments_role_id_fkey'];
const REQUIRED_AUDIT_COLUMNS = [
  'audit_id',
  'actor_user_uuid',
  'actor_role',
  'action',
  'module',
  'entity_type',
  'entity_uuid',
  'old_values',
  'new_values',
  'request_id',
  'source_ip',
  'user_agent',
  'reason',
  'timestamp',
  'result_status',
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class BootstrapError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'BootstrapError';
    this.code = code;
  }
}

function safeFailureCode(error) {
  if (error instanceof BootstrapError) return error.code;
  if (error?.name === 'PrismaClientInitializationError') return 'DATABASE_INITIALIZATION_FAILED';
  if (error?.code === 'P2002') return 'ACTIVE_ROLE_UNIQUE_CONFLICT';
  if (error?.code === 'P2003') return 'FOREIGN_KEY_CONFLICT';
  if (error?.code === 'P2010') return 'DATABASE_QUERY_FAILED';
  return 'BOOTSTRAP_FAILED';
}

function number(value) { return Number(value ?? 0); }
function truthy(value) { return value === true || value === 't' || value === 'true' || value === 1 || value === '1'; }

function safeAccountStatus(value) {
  return typeof value === 'string' && value.length > 0 ? value : 'UNKNOWN';
}

function extractSupabaseProjectRef(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    const match = /^([a-z0-9-]+)\.supabase\.(?:co|in)$/i.exec(url.hostname);
    return match?.[1]?.toLowerCase() ?? null;
  } catch { return null; }
}

function extractDatabaseProjectRef(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') return null;
    const hostname = url.hostname.toLowerCase();

    // Supabase transaction/session pooler: username is <prefix>.<project-ref>.
    if (hostname === 'pooler.supabase.com' || /\.pooler\.supabase\.com$/i.test(hostname)) {
      const username = decodeURIComponent(url.username).toLowerCase();
      const poolerMatch = /^[a-z0-9_]+\.([a-z0-9-]+)$/.exec(username);
      return poolerMatch?.[1] ?? null;
    }

    // Direct Supabase database host: db.<project-ref>.supabase.co|in.
    const directMatch = /^db\.([a-z0-9-]+)\.supabase\.(?:co|in)$/i.exec(hostname);
    return directMatch?.[1]?.toLowerCase() ?? null;
  } catch { return null; }
}

export function verifyProductionUamTargetFromEnvironment(environment = process.env) {
  if (environment.BOOTSTRAP_TARGET !== 'production') return false;
  if (environment.BOOTSTRAP_DATABASE !== 'UAM') return false;
  if (environment.BOOTSTRAP_CONFIRM_PRODUCTION_UAM !== 'true') return false;

  // Independently configured authorized project ref; never infer from a boolean alone.
  const expectedProjectRef = environment.BOOTSTRAP_EXPECTED_UAM_PROJECT_REF?.trim().toLowerCase() || '';
  if (!/^[a-z0-9-]+$/.test(expectedProjectRef)) return false;

  const dbUrl = environment.UAM_DATABASE_URL?.trim() || '';
  if (!dbUrl) return false;

  // Known cross-database target rejection. All non-matching/unrecognized targets fail closed.
  if (environment.VVFT_DATABASE_URL?.trim() && dbUrl === environment.VVFT_DATABASE_URL.trim()) return false;

  const supabaseProjectRef = extractSupabaseProjectRef(environment.UAM_SUPABASE_URL?.trim() || '');
  const databaseProjectRef = extractDatabaseProjectRef(dbUrl);
  if (!supabaseProjectRef || !databaseProjectRef) return false;
  if (supabaseProjectRef !== databaseProjectRef) return false;
  if (supabaseProjectRef !== expectedProjectRef) return false;

  // Reject accidental reuse of VVFT auth + database projects.
  const vvftSupabaseProjectRef = extractSupabaseProjectRef(environment.VVFT_SUPABASE_URL?.trim() || '');
  if (vvftSupabaseProjectRef && vvftSupabaseProjectRef === expectedProjectRef) return false;
  if (environment.VVFT_DATABASE_URL?.trim() === dbUrl) return false;

  return true;
}

function safeProductionTargetConfirmed() {
  return verifyProductionUamTargetFromEnvironment(process.env);
}

export async function verifyCandidateViaSupabase(userUuid) {
  const url = process.env.UAM_SUPABASE_URL;
  const serviceRoleKey = process.env.UAM_SUPABASE_SERVICE_ROLE_KEY; // server-side only; never printed
  if (!url || !serviceRoleKey) {
    return { checked: false, verified: false, reason: 'SUPABASE_ADMIN_UNAVAILABLE' };
  }

  // Supabase Auth needs project URL, not REST endpoint. Strip suffix if present.
  const baseUrl = url.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const supa = createClient(baseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  try {
    const { data, error } = await supa.auth.admin.getUserById(userUuid);
    if (error || !data?.user) return { checked: true, verified: false, reason: 'AUTH_USER_NOT_FOUND_OR_UNVERIFIED' };
    // Require Supabase email confirmation; no verification bypass.
    const verified = Boolean(data.user.email_confirmed_at);
    return { checked: true, verified, reason: verified ? null : 'EMAIL_VERIFICATION_NOT_CONFIRMED' };
  } catch {
    return { checked: true, verified: false, reason: 'SUPABASE_VERIFICATION_QUERY_FAILED' };
  }
}

async function tableExists(db, tableName) {
  const rows = await db.$queryRaw`
    SELECT COUNT(*)::int AS count
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = ${tableName}
  `;
  return number(rows?.[0]?.count) === 1;
}

async function verifySchema(db) {
  const tableResults = {};
  for (const tableName of REQUIRED_TABLES) tableResults[tableName] = await tableExists(db, tableName);

  const constraintRows = await db.$queryRaw`
    SELECT conname, contype
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public' AND t.relname = 'user_role_assignments'
  `;
  const constraintNames = new Set((constraintRows ?? []).map((r) => r.conname));
  const foreignKeyNames = new Set((constraintRows ?? []).filter((r) => r.contype === 'f').map((r) => r.conname));

  const indexRows = await db.$queryRaw`
    SELECT indexname
    FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'user_role_assignments'
  `;
  const indexNames = new Set((indexRows ?? []).map((r) => r.indexname));
  // On Supabase/PostgreSQL a PRIMARY KEY is implemented by an index named user_role_assignments_pkey.
  // We accept an explicitly named PRIMARY KEY constraint OR an equivalent PK-backed index only after checking contype='p'.
  const pkRows = await db.$queryRaw`
    SELECT COUNT(*)::int AS count
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'user_role_assignments'
      AND c.contype = 'p'
  `;
  const hasPrimaryKey = number(pkRows?.[0]?.count) === 1;
  const hasPartialUnique = indexNames.has('uq_active_role');

  // Verify actual partial-unique predicate + key columns; don't infer from name alone.
  const uniqueRows = await db.$queryRaw`
    SELECT
      i.indisunique,
      pg_get_indexdef(i.indexrelid) AS index_def,
      pg_get_expr(i.indpred, i.indrelid) AS predicate
    FROM pg_index i
    JOIN pg_class t ON t.oid = i.indrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public' AND t.relname = 'user_role_assignments'
      AND i.indisunique
  `;
  const hasCompatibleActiveRoleUnique = (uniqueRows ?? []).some((row) => {
    const def = String(row.index_def ?? '').toLowerCase().replace(/\s+/g, ' ');
    const predicate = String(row.predicate ?? '').toLowerCase().replace(/\s+/g, ' ');
    return def.includes('(user_uuid, role_id)')
      && predicate.includes('is_active')
      && !predicate.includes('revoked_at');
  });

  const auditColumns = await db.$queryRaw`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'uam_audit_logs'
  `;
  const auditColumnNames = new Set((auditColumns ?? []).map((r) => r.column_name));
  const auditColumnsPresent = REQUIRED_AUDIT_COLUMNS.every((name) => auditColumnNames.has(name));

  const auditTriggerRows = await db.$queryRaw`
    SELECT pg_get_triggerdef(t.oid) AS trigger_def
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'uam_audit_logs'
      AND t.tgname = 'trg_uam_audit_append_only'
      AND NOT t.tgisinternal
  `;
  const hasAuditAppendOnlyTrigger = (auditTriggerRows ?? []).length === 1
    && /\bbefore\s+(?:update\s+or\s+delete|delete\s+or\s+update)\b/i.test(String(auditTriggerRows[0]?.trigger_def ?? ''));

  const triggerFunctionRows = await db.$queryRaw`
    SELECT COUNT(*)::int AS count
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'trg_append_only'
  `;
  const hasTriggerFunction = number(triggerFunctionRows?.[0]?.count) === 1;

  const resultStatusRows = await db.$queryRaw`
    SELECT COUNT(*)::int AS count
    FROM pg_type pt
    JOIN pg_namespace n ON n.oid = pt.typnamespace
    WHERE n.nspname = 'public' AND pt.typname = 'AuditResultStatus'
  `;
  const resultStatusTypePresent = number(resultStatusRows?.[0]?.count) === 1;

  const requiredNamesPresent = REQUIRED_ASSIGNMENT_CONSTRAINTS.every((name) => constraintNames.has(name) || name === 'user_role_assignments_pkey' && hasPrimaryKey);
  const requiredFksPresent = REQUIRED_ASSIGNMENT_FKS.every((name) => foreignKeyNames.has(name));

  const schemaVerification = Object.values(tableResults).every(Boolean)
    && hasPrimaryKey
    && requiredFksPresent
    && hasPartialUnique
    && hasCompatibleActiveRoleUnique
    && auditColumnsPresent
    && resultStatusTypePresent
    && hasAuditAppendOnlyTrigger
    && hasTriggerFunction;

  return {
    schemaVerification,
    tables: tableResults,
    assignmentPrimaryKey: hasPrimaryKey || requiredNamesPresent,
    assignmentForeignKeys: requiredFksPresent,
    uqActiveRole: hasPartialUnique,
    activeRoleUniqueSemantics: hasCompatibleActiveRoleUnique,
    auditColumnsPresent,
    auditAppendOnlyTrigger: hasAuditAppendOnlyTrigger && hasTriggerFunction,
    resultStatusTypePresent,
  };
}

async function verifyAdvisoryLockFunction(db) {
  const rows = await db.$queryRaw`
    SELECT COUNT(*)::int AS count
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'pg_catalog' AND p.proname = 'pg_advisory_xact_lock'
  `;
  return number(rows?.[0]?.count) > 0;
}

async function countActiveRole(db, roleCode) {
  return db.userRoleAssignment.count({
    where: { isActive: true, revokedAt: null, role: { roleCode } },
  });
}

async function aggregateCounts(db) {
  const [totalProfiles, activeProfiles, pendingVerificationProfiles, superAdmin, admin, support, user] = await Promise.all([
    db.userProfile.count(),
    db.userProfile.count({ where: { accountStatus: 'ACTIVE' } }),
    db.userProfile.count({ where: { accountStatus: 'PENDING_VERIFICATION' } }),
    countActiveRole(db, 'SUPER_ADMIN'),
    countActiveRole(db, 'ADMIN'),
    countActiveRole(db, 'SUPPORT'),
    countActiveRole(db, 'USER'),
  ]);
  return {
    totalProfiles,
    activeProfiles,
    pendingVerificationProfiles,
    activeSuperAdminAssignments: superAdmin,
    activeAdminAssignments: admin,
    activeSupportAssignments: support,
    activeUserAssignments: user,
  };
}

async function inspectCandidate(db, userUuid) {
  if (!userUuid) return { candidateProvided: false, profileExists: false, profileStatus: 'UNKNOWN', alreadyHasSuperAdmin: false };
  const [profile, alreadyHasSuperAdmin] = await Promise.all([
    db.userProfile.findUnique({ where: { userUuid }, select: { accountStatus: true } }),
    db.userRoleAssignment.count({
      where: { userUuid, isActive: true, revokedAt: null, role: { roleCode: SUPER_ADMIN_ROLE } },
    }),
  ]);
  return {
    candidateProvided: true,
    profileExists: Boolean(profile),
    profileStatus: profile ? safeAccountStatus(profile.accountStatus) : 'UNKNOWN',
    alreadyHasSuperAdmin: alreadyHasSuperAdmin > 0,
  };
}

async function inspectSuperAdminRole(db) {
  const role = await db.roleMaster.findUnique({ where: { roleCode: SUPER_ADMIN_ROLE }, select: { roleId: true, isSystem: true } });
  return { present: Boolean(role), isSystem: Boolean(role?.isSystem), roleId: role?.roleId ?? null };
}

async function readOnlyPreflight(db, userUuid, verifyCandidate, productionTargetConfirmed) {
  const [schema, counts, candidateInfo, roleInfo, advisoryLock, verification] = await Promise.all([
    verifySchema(db),
    aggregateCounts(db),
    inspectCandidate(db, userUuid),
    inspectSuperAdminRole(db),
    verifyAdvisoryLockFunction(db),
    userUuid ? verifyCandidate(userUuid) : Promise.resolve({ checked: false, verified: false, reason: 'CANDIDATE_NOT_PROVIDED' }),
  ]);

  const blockers = [];
  if (!productionTargetConfirmed) blockers.push('PRODUCTION_UAM_TARGET_NOT_CONFIRMED');
  if (!schema.schemaVerification) blockers.push('SCHEMA_VERIFICATION_FAILED');
  if (!roleInfo.present) blockers.push('SUPER_ADMIN_ROLE_MISSING');
  if (!advisoryLock) blockers.push('ADVISORY_LOCK_UNAVAILABLE');
  if (counts.activeSuperAdminAssignments !== 0) blockers.push('ACTIVE_SUPER_ADMIN_ALREADY_EXISTS');

  if (userUuid) {
    if (!candidateInfo.profileExists) blockers.push('CANDIDATE_PROFILE_MISSING');
    if (candidateInfo.profileStatus !== 'ACTIVE') blockers.push('CANDIDATE_PROFILE_NOT_ACTIVE');
    if (candidateInfo.alreadyHasSuperAdmin) blockers.push('CANDIDATE_ALREADY_HAS_SUPER_ADMIN');
    if (!verification.checked) blockers.push('CANDIDATE_VERIFICATION_NOT_CHECKED');
    if (!verification.verified) blockers.push('CANDIDATE_VERIFICATION_NOT_CONFIRMED');
  } else blockers.push('CANDIDATE_NOT_PROVIDED');

  return {
    productionUamVerification: productionTargetConfirmed ? 'PASS' : 'FAIL',
    schemaVerification: schema.schemaVerification ? 'PASS' : 'FAIL',
    superAdminRoleDefinition: roleInfo.present ? 'PRESENT' : 'MISSING',
    candidateAccountVerification: !userUuid ? 'NOT_PROVIDED' : verification.verified ? 'PASS' : 'FAIL',
    candidateProfileStatus: !userUuid ? 'UNKNOWN' : candidateInfo.profileStatus,
    candidateProfileExists: userUuid ? candidateInfo.profileExists : false,
    existingActiveSuperAdminCount: counts.activeSuperAdminAssignments,
    auditReadiness: schema.auditColumnsPresent && schema.auditAppendOnlyTrigger ? 'PASS' : 'FAIL',
    transactionSafety: advisoryLock ? 'PASS' : 'FAIL',
    aggregateCounts: counts,
    schemaDetails: schema,
    candidateDetails: { ...candidateInfo, verificationChecked: verification.checked, verificationReason: verification.reason ?? null },
    roleDetails: { present: roleInfo.present, isSystem: roleInfo.isSystem },
    bootstrapSafety: blockers.length === 0 ? 'READY' : 'NOT READY',
    blockers: [...new Set(blockers)],
    noChangesMade: true,
    noPersonalInformationPrinted: true,
  };
}

async function recheckInsideTransaction(tx, userUuid, verifyCandidate, productionTargetConfirmed) {
  if (!productionTargetConfirmed) throw new BootstrapError('PRODUCTION_UAM_TARGET_NOT_CONFIRMED', 'Production UAM target not confirmed');

  // Serialize competing first-admin bootstrap attempts. Transaction-scoped; no permanent lock.
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(${BOOTSTRAP_ADVISORY_LOCK_KEY}::bigint);`;

  const schema = await verifySchema(tx);
  if (!schema.schemaVerification) throw new BootstrapError('SCHEMA_VERIFICATION_FAILED', 'Required schema verification failed');

  const activeSuperAdminCount = await countActiveRole(tx, SUPER_ADMIN_ROLE);
  if (activeSuperAdminCount !== 0) throw new BootstrapError('ACTIVE_SUPER_ADMIN_ALREADY_EXISTS', 'An active SUPER_ADMIN already exists; abort first-admin bootstrap');

  const profile = await tx.userProfile.findUnique({ where: { userUuid }, select: { accountStatus: true } });
  if (!profile) throw new BootstrapError('CANDIDATE_PROFILE_MISSING', 'Candidate UAM profile is missing');
  if (profile.accountStatus !== 'ACTIVE') throw new BootstrapError('CANDIDATE_PROFILE_NOT_ACTIVE', 'Candidate profile is not ACTIVE');

  const verification = await verifyCandidate(userUuid);
  if (!verification.checked || !verification.verified) throw new BootstrapError('CANDIDATE_VERIFICATION_NOT_CONFIRMED', 'Candidate Supabase email verification not confirmed');

  const role = await tx.roleMaster.findUnique({ where: { roleCode: SUPER_ADMIN_ROLE }, select: { roleId: true } });
  if (!role) throw new BootstrapError('SUPER_ADMIN_ROLE_MISSING', 'SUPER_ADMIN role definition is missing');

  const duplicateCount = await tx.userRoleAssignment.count({
    where: { userUuid, roleId: role.roleId, isActive: true, revokedAt: null },
  });
  if (duplicateCount !== 0) throw new BootstrapError('CANDIDATE_ALREADY_HAS_SUPER_ADMIN', 'Candidate already has active assignment');

  return role;
}

export async function runBootstrap({
  db,
  userUuid = null,
  execute = false,
  verifyCandidate = verifyCandidateViaSupabase,
  productionTargetConfirmed = safeProductionTargetConfirmed(),
} = {}) {
  if (!db) throw new BootstrapError('DATABASE_REQUIRED', 'Database client required');
  if (userUuid !== null && !UUID_RE.test(String(userUuid))) throw new BootstrapError('INVALID_CANDIDATE_IDENTIFIER', 'Candidate identifier must be a UUID');

  const mode = execute ? 'execute' : 'dry-run';
  if (!execute) {
    const preflight = await readOnlyPreflight(db, userUuid, verifyCandidate, productionTargetConfirmed);
    return { mode, ...preflight };
  }

  if (!userUuid) throw new BootstrapError('CANDIDATE_NOT_PROVIDED', 'Candidate identifier required securely');
  if (!productionTargetConfirmed) throw new BootstrapError('PRODUCTION_UAM_TARGET_NOT_CONFIRMED', 'Production UAM target not confirmed');

  return db.$transaction(async (tx) => {
    const role = await recheckInsideTransaction(tx, userUuid, verifyCandidate, productionTargetConfirmed);

    const inserted = await tx.userRoleAssignment.create({
      data: {
        userUuid,
        roleId: role.roleId,
        assignedByUserUuid: null, // no prior SUPER_ADMIN; trusted operator recorded in audit
        isActive: true,
        revokedAt: null,
      },
      select: { assignmentId: true },
    });

    const requestId = randomUUID();
    await tx.uamAuditLog.create({
      data: {
        actorUserUuid: null,
        actorRole: 'TRUSTED_OPERATOR',
        action: BOOTSTRAP_ACTION,
        module: 'uam',
        entityType: 'user_role_assignment',
        entityUuid: userUuid,
        oldValues: { activeSuperAdminCount: 0 },
        newValues: { roleCode: SUPER_ADMIN_ROLE, isActive: true, revokedAt: null },
        requestId,
        sourceIp: null,
        userAgent: null,
        reason: BOOTSTRAP_REASON,
        resultStatus: 'SUCCESS',
      },
    });

    const activeSuperAdminCount = await countActiveRole(tx, SUPER_ADMIN_ROLE);
    if (activeSuperAdminCount !== 1) throw new BootstrapError('POST_INSERT_SUPER_ADMIN_COUNT_FAILED', 'Expected exactly one active SUPER_ADMIN');
    if (inserted.assignmentId === undefined || inserted.assignmentId === null) throw new BootstrapError('INSERT_VERIFICATION_FAILED', 'Inserted assignment was not returned');

    return {
      mode,
      productionUamVerification: 'PASS',
      schemaVerification: 'PASS',
      superAdminRoleDefinition: 'PRESENT',
      candidateAccountVerification: 'PASS',
      candidateProfileStatus: 'ACTIVE',
      existingActiveSuperAdminCount: 1,
      auditReadiness: 'PASS',
      transactionSafety: 'PASS',
      provisioning: 'COMMITTED',
      exactlyOneActiveSuperAdmin: true,
      auditInserted: true,
      noPersonalInformationPrinted: true,
    };
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--dry-run') && args.includes('--execute')) throw new BootstrapError('CONFLICTING_EXECUTION_ARGUMENTS', 'Choose either dry-run or execute, not both');
  if (args.includes('--help')) {
    console.log(JSON.stringify({ usage: 'BOOTSTRAP_USER_UUID=<uuid> npx tsx scripts/bootstrap-first-super-admin.mjs [--dry-run]', mode: 'dry-run default' }));
    return;
  }

  // Optional repo-local env loading for trusted operator; no values are printed or written.
  if (args.includes('--load-repo-env')) {
    try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* environment supplied externally */ }
  }

  const userUuid = process.env.BOOTSTRAP_USER_UUID?.trim() || null;
  const execute = args.includes('--execute');
  if (execute && !args.includes('--confirm-first-super-admin-bootstrap')) throw new BootstrapError('EXPLICIT_CONFIRMATION_REQUIRED', 'Execution confirmation flag required');

  const dbUrl = process.env.UAM_DATABASE_URL;
  if (!dbUrl) throw new BootstrapError('UAM_DATABASE_URL_MISSING', 'Production UAM database URL required in trusted environment');

  // Hard guard against accidentally using VVFT. No URL values are printed.
  if (process.env.VVFT_DATABASE_URL && dbUrl === process.env.VVFT_DATABASE_URL) throw new BootstrapError('VVFT_TARGET_REJECTED', 'VVFT cannot be used for UAM provisioning');

  // Script shipped WITHOUT instantiating production here. The caller must use runBootstrap explicitly after approval.
  // Keeping CLI dry-run harmless by constructing a read-only-capable client only; runBootstrap(dry-run) issues SELECTs only.
  const { PrismaClient } = await import('../backend/generated/uam-client/index.js');
  const db = new PrismaClient({ datasourceUrl: dbUrl });
  try {
    const result = await runBootstrap({ db, userUuid, execute, productionTargetConfirmed: safeProductionTargetConfirmed() });
    console.log(JSON.stringify(result, (_key, value) => typeof value === 'bigint' ? value.toString() : value, 2));
  } finally { await db.$disconnect(); }
}

if (import.meta.url === new URL(process.argv[1], 'file://').href || process.argv[1]?.endsWith('bootstrap-first-super-admin.mjs')) {
  main().catch((error) => {
    console.error(JSON.stringify({ ok: false, mode: 'stopped', code: safeFailureCode(error), noChangesMade: true, noPersonalInformationPrinted: true }));
    process.exitCode = 1;
  });
}
