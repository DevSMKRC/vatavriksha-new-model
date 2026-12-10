import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '../backend/generated/uam-client/index.js';
import { runBootstrap, verifyProductionUamTargetFromEnvironment } from './bootstrap-first-super-admin.mjs';

const disposableDatabaseUrl = process.env.VVFT_DISPOSABLE_POSTGRES_URL?.trim() || null;
const integrationTest = disposableDatabaseUrl ? test : test.skip;
const migrationRoot = new URL('../prisma/uam/migrations/', import.meta.url);
const userUuid = randomUUID();

async function rejectsCode(fn, code) {
  await assert.rejects(fn, (error) => error?.code === code || error?.message === code);
}

function makeDryRunDb({ activeSuperAdmins = 0 } = {}) {
  const calls = { writes: 0 };
  return {
    calls,
    db: {
      userProfile: {
        count: async ({ where } = {}) => {
          if (!where) return 0;
          if (where.accountStatus === 'ACTIVE') return 0;
          if (where.accountStatus === 'PENDING_VERIFICATION') return 0;
          return 0;
        },
        findUnique: async () => null,
        create: async () => { calls.writes += 1; },
      },
      userRoleAssignment: {
        count: async ({ where } = {}) => where?.role?.roleCode === 'SUPER_ADMIN' ? activeSuperAdmins : 0,
        create: async () => { calls.writes += 1; },
      },
      roleMaster: { findUnique: async () => ({ roleId: 1n, isSystem: true }) },
      uamAuditLog: { create: async () => { calls.writes += 1; } },
      $queryRaw: async () => [{ count: 1 }],
      $transaction: async () => { calls.writes += 1; throw new Error('must not run in dry run'); },
    },
  };
}

function verifiedCandidate() {
  return async () => ({ checked: true, verified: true, reason: null });
}

function readMigration(name) {
  return readFileSync(new URL(name, migrationRoot), 'utf8');
}

async function applyCheckedInMigrations(db) {
  // Disposable test DB only. Checked-in migration files are read, never changed.
  await db.$executeRawUnsafe('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await db.$executeRawUnsafe(readMigration('20261202112145_init/migration.sql'));
  await db.$executeRawUnsafe(readMigration('20261202112146_rls_constraints/migration.sql'));
}

async function resetProvisioningTables(db) {
  await db.$executeRawUnsafe(`
    TRUNCATE
      user_role_assignments,
      user_profiles,
      uam_audit_logs,
      security_audit_logs,
      user_sessions,
      user_login_history,
      user_mfa_settings,
      user_mfa_recovery_codes,
      password_reset_audit
    RESTART IDENTITY CASCADE
  `);
}

async function createSyntheticActiveProfile(db) {
  await db.userProfile.create({
    data: {
      userUuid,
      username: `test-${randomUUID()}`,
      email: `${randomUUID()}@example.invalid`,
      fullName: 'Disposable test profile', // synthetic; never printed
      accountStatus: 'ACTIVE',
      termsAcceptedAt: new Date(),
      privacyConsentAt: new Date(),
    },
  });
}

async function activeSuperAdminCount(db) {
  return db.userRoleAssignment.count({
    where: { isActive: true, revokedAt: null, role: { roleCode: 'SUPER_ADMIN' } },
  });
}

async function runConfirmedBootstrap(db) {
  return runBootstrap({
    db,
    userUuid,
    execute: true,
    verifyCandidate: verifiedCandidate(),
    productionTargetConfirmed: true,
  });
}

// ---------- Unit tests: no database required; no printing; no production target ----------

test('production UAM identity requires independently matching project ref + Supabase + UAM DB; rejects wrong + unknown + VVFT targets', () => {
  const valid = {
    BOOTSTRAP_TARGET: 'production',
    BOOTSTRAP_DATABASE: 'UAM',
    BOOTSTRAP_CONFIRM_PRODUCTION_UAM: 'true',
    BOOTSTRAP_EXPECTED_UAM_PROJECT_REF: 'expecteduam',
    UAM_DATABASE_URL: 'postgresql://uam_app.expecteduam:test-only@aws-0.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1',
    UAM_SUPABASE_URL: 'https://expecteduam.supabase.co',
    VVFT_DATABASE_URL: 'postgresql://vvft_app.vvftproject:test-only@aws-0.pooler.supabase.com:6543/postgres',
    VVFT_SUPABASE_URL: 'https://vvftproject.supabase.co',
  };
  assert.equal(verifyProductionUamTargetFromEnvironment(valid), true);

  for (const blocked of [
    { ...valid, BOOTSTRAP_EXPECTED_UAM_PROJECT_REF: 'wronguam' }, // wrong authorized project ref
    { ...valid, BOOTSTRAP_EXPECTED_UAM_PROJECT_REF: '' },         // unrecognized target
    { ...valid, BOOTSTRAP_EXPECTED_UAM_PROJECT_REF: 'vvftproject' },
    { ...valid, UAM_DATABASE_URL: valid.VVFT_DATABASE_URL },       // VVFT rejection
    { ...valid, UAM_DATABASE_URL: 'postgresql://uam_app.wronguam:test-only@aws-0.pooler.supabase.com:6543/postgres' },
    { ...valid, UAM_DATABASE_URL: 'postgresql://postgres:test-only@localhost:5432/postgres' }, // local
    { ...valid, UAM_DATABASE_URL: 'postgresql://postgres:test-only@db.dev.example.invalid:5432/postgres' }, // unknown
    { ...valid, UAM_DATABASE_URL: 'postgresql://uam_app.expecteduam:test-only@aws-0.pooler.supabase.com.evil.invalid:6543/postgres' },
    { ...valid, UAM_SUPABASE_URL: 'https://wronguam.supabase.co' },
    { ...valid, UAM_SUPABASE_URL: 'https://expecteduam.supabase.co.evil.invalid' },
    { ...valid, BOOTSTRAP_TARGET: 'staging' },
    { ...valid, BOOTSTRAP_DATABASE: 'VVFT' },
    { ...valid, BOOTSTRAP_CONFIRM_PRODUCTION_UAM: '' },
  ]) assert.equal(verifyProductionUamTargetFromEnvironment(blocked), false);
});

test('invalid candidate identifier is rejected before DB access', async () => {
  await rejectsCode(() => runBootstrap({ db: {}, userUuid: 'not-a-uuid' }), 'INVALID_CANDIDATE_IDENTIFIER');
});

test('CLI rejects conflicting --dry-run + --execute before DB access', () => {
  const script = fileURLToPath(new URL('./bootstrap-first-super-admin.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script, '--dry-run', '--execute'], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '' },
  });
  assert.notEqual(result.status, 0);
  const payload = JSON.parse(result.stderr.trim());
  assert.equal(payload.code, 'CONFLICTING_EXECUTION_ARGUMENTS');
  assert.equal(payload.noPersonalInformationPrinted, true);
  assert.equal(payload.noChangesMade, true);
  assert.doesNotMatch(result.stderr, /postgres(?:ql)?:\/\//i);
});

test('execute requires a securely supplied candidate', async () => {
  await rejectsCode(() => runBootstrap({ db: {}, execute: true, productionTargetConfirmed: true }), 'CANDIDATE_NOT_PROVIDED');
});

test('execute requires explicit confirmed production target API flag; script never runs it implicitly', async () => {
  await rejectsCode(
    () => runBootstrap({ db: {}, execute: true, userUuid: randomUUID(), productionTargetConfirmed: false }),
    'PRODUCTION_UAM_TARGET_NOT_CONFIRMED',
  );
});

test('dry run performs no writes and does not enter transaction', async () => {
  const { db, calls } = makeDryRunDb();
  const result = await runBootstrap({ db, userUuid: null, execute: false, productionTargetConfirmed: true });
  assert.equal(result.mode, 'dry-run');
  assert.equal(result.noChangesMade, true);
  assert.equal(calls.writes, 0);
});

test('dry run detects existing active SUPER_ADMIN', async () => {
  const { db, calls } = makeDryRunDb({ activeSuperAdmins: 1 });
  const result = await runBootstrap({ db, userUuid: null, execute: false, productionTargetConfirmed: true });
  assert.ok(result.blockers.includes('ACTIVE_SUPER_ADMIN_ALREADY_EXISTS'));
  assert.equal(result.existingActiveSuperAdminCount, 1);
  assert.equal(calls.writes, 0);
});

// ---------- Actual PostgreSQL + Prisma integration; SKIPPED unless disposable test DB ----------

if (disposableDatabaseUrl) {
  if (disposableDatabaseUrl === process.env.UAM_DATABASE_URL) throw new Error('Refusing production UAM test target');
  if (disposableDatabaseUrl === process.env.VVFT_DATABASE_URL) throw new Error('Refusing VVFT test target');
  if (process.env.VVFT_DISPOSABLE_TEST !== 'true') throw new Error('VVFT_DISPOSABLE_TEST=true required for disposable integration testing');
}

integrationTest('actual PostgreSQL + Prisma: successful assignment + audit + duplicate + concurrent + advisory + rollback', async () => {
  const db = new PrismaClient({ datasourceUrl: disposableDatabaseUrl });
  try {
    await applyCheckedInMigrations(db);

    // 1. Successful transaction + one assignment + one audit insertion.
    await resetProvisioningTables(db);
    await createSyntheticActiveProfile(db);
    const result = await runConfirmedBootstrap(db);
    assert.equal(result.provisioning, 'COMMITTED');
    assert.equal(await activeSuperAdminCount(db), 1);

    const auditRows = await db.uamAuditLog.findMany({
      where: { action: 'FIRST_SUPER_ADMIN_BOOTSTRAP', module: 'uam', entityType: 'user_role_assignment' },
    });
    assert.equal(auditRows.length, 1);
    const audit = auditRows[0];
    assert.equal(audit.actorRole, 'TRUSTED_OPERATOR');
    assert.equal(audit.entityUuid, userUuid);
    assert.equal(audit.reason, 'First production Super Admin bootstrap');
    assert.equal(audit.resultStatus, 'SUCCESS');
    assert.equal(typeof audit.auditId, 'bigint');
    assert.ok(audit.timestamp instanceof Date);
    assert.deepEqual(audit.oldValues, { activeSuperAdminCount: 0 });
    assert.deepEqual(audit.newValues, { roleCode: 'SUPER_ADMIN', isActive: true, revokedAt: null });

    // 2. Duplicate bootstrap prevention; no second assignment/audit.
    await rejectsCode(() => runConfirmedBootstrap(db), 'ACTIVE_SUPER_ADMIN_ALREADY_EXISTS');
    assert.equal(await activeSuperAdminCount(db), 1);
    assert.equal(await db.uamAuditLog.count({ where: { action: 'FIRST_SUPER_ADMIN_BOOTSTRAP' } }), 1);

    // 3. Concurrent execution protection in a fresh reset; exactly one commits.
    await resetProvisioningTables(db);
    await createSyntheticActiveProfile(db);
    const concurrent = await Promise.allSettled([runConfirmedBootstrap(db), runConfirmedBootstrap(db)]);
    assert.equal(concurrent.filter((x) => x.status === 'fulfilled').length, 1);
    assert.equal(concurrent.filter((x) => x.status === 'rejected').length, 1);
    assert.equal(await activeSuperAdminCount(db), 1);
    assert.equal(await db.uamAuditLog.count({ where: { action: 'FIRST_SUPER_ADMIN_BOOTSTRAP' } }), 1);
  } finally { await db.$disconnect(); }
});

integrationTest('actual PostgreSQL + Prisma: rollback when audit insertion fails', async () => {
  const db = new PrismaClient({ datasourceUrl: disposableDatabaseUrl });
  try {
    await applyCheckedInMigrations(db);
    await resetProvisioningTables(db);
    await createSyntheticActiveProfile(db);

    await db.$executeRawUnsafe(`
      CREATE FUNCTION test_fail_first_admin_audit() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'forced disposable audit insertion failure';
      END;
      $$ LANGUAGE plpgsql;
    `);
    await db.$executeRawUnsafe(`
      CREATE TRIGGER trg_test_fail_first_admin_audit
      BEFORE INSERT ON uam_audit_logs
      FOR EACH ROW EXECUTE FUNCTION test_fail_first_admin_audit();
    `);

    await assert.rejects(runConfirmedBootstrap(db));
    assert.equal(await activeSuperAdminCount(db), 0);
    assert.equal(await db.uamAuditLog.count(), 0);
  } finally { await db.$disconnect(); }
});

integrationTest('actual PostgreSQL: advisory transaction lock serialization', async () => {
  const db1 = new PrismaClient({ datasourceUrl: disposableDatabaseUrl });
  const db2 = new PrismaClient({ datasourceUrl: disposableDatabaseUrl });
  try {
    let releaseFirst;
    const release = new Promise((resolve) => { releaseFirst = resolve; });
    let firstAcquired;
    const acquired = new Promise((resolve) => { firstAcquired = resolve; });
    let secondAcquired = false;

    const first = db1.$transaction(async (tx) => {
      await tx.$queryRawUnsafe('SELECT pg_advisory_xact_lock($1::bigint)', 2026120801);
      firstAcquired();
      await release;
    });

    await acquired;
    const second = db2.$transaction(async (tx) => {
      await tx.$queryRawUnsafe('SELECT pg_advisory_xact_lock($1::bigint)', 2026120801);
      secondAcquired = true;
    });

    // The second transaction cannot complete while the first holds the transaction lock.
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    assert.equal(secondAcquired, false);
    releaseFirst();
    await Promise.all([first, second]);
    assert.equal(secondAcquired, true);
  } finally { await db1.$disconnect(); await db2.$disconnect(); }
});
