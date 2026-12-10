// Only isolated in-memory PostgreSQL. No connection URLs or existing databases used.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const engine = process.env.PGLITE_MODULE_PATH ? pathToFileURL(process.env.PGLITE_MODULE_PATH).href : '@electric-sql/pglite';
const { PGlite } = await import(engine);
const source = spawnSync('python3', ['-c', "import sys,json;sys.path.insert(0,'scripts');from readonly_inspection import RUNTIME_SQL,CATALOG_SQL,HISTORY_SQL,APP_ROLE_SQL;print(json.dumps([RUNTIME_SQL,CATALOG_SQL,HISTORY_SQL,APP_ROLE_SQL]))"], { cwd: root, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, encoding: 'utf8' });
assert.equal(source.status, 0);
const [runtime, catalog, history, roleSql] = JSON.parse(source.stdout);
for (const kind of ['uam', 'vvft']) {
  const db = new PGlite();
  try {
    for (const migration of (await fs.readdir(path.join(root, 'prisma', kind, 'migrations'))).filter((name) => /^\d{14}_/.test(name)).sort()) {
      const sql = (await fs.readFile(path.join(root, 'prisma', kind, 'migrations', migration, 'migration.sql'), 'utf8')).replace(/CREATE EXTENSION IF NOT EXISTS pgcrypto;/g, '');
      await db.exec(sql);
    }
    await db.transaction(async (tx) => {
      await tx.exec('SET TRANSACTION READ ONLY');
      const result = (await tx.query(catalog)).rows[0].json_build_object;
      assert.equal(result.readOnly, true);
      assert.equal(result.tables.length, kind === 'uam' ? 13 : 38);
      assert.equal(result.historyPresent, false);
      assert.ok(result.columns.length > 100);
    });
    await db.transaction(async (tx) => {
      await tx.exec(`SET TRANSACTION READ ONLY; SET LOCAL ROLE ${kind}_app`);
      const result = (await tx.query(runtime.replaceAll('__EXPECTED_APP_ROLE__', kind + '_app'))).rows[0].json_build_object;
      assert.equal(result.readOnly, true); assert.equal(result.appRoleUsage, true);
      assert.equal(result.roleSuperuser, false); assert.equal(result.roleBypassRls, false);
      assert.equal(result.ownsPublicTables, false); assert.equal(typeof result.publicSchemaCreate, 'boolean');
    });
    await db.transaction(async (tx) => {
      await tx.exec('SET TRANSACTION READ ONLY');
      const role = (await tx.query(roleSql.replaceAll('__EXPECTED_APP_ROLE__', kind + '_app'))).rows[0].json_build_object;
      assert.equal(role.exists, true); assert.equal(role.loginEnabled, false);
      assert.equal(role.superuser, false); assert.equal(role.bypassRls, false);
      assert.equal(role.ownsOrInheritsPublicTableOwner, false);
      const absent = (await tx.query(roleSql.replaceAll('__EXPECTED_APP_ROLE__', 'nonexistent_role_fixture'))).rows[0].json_build_object;
      assert.equal(absent.exists, false); assert.equal(absent.loginEnabled, null);
    });
    // Setup is ONLY this disposable in-memory engine, never inspection SQL or existing DBs.
    await db.exec(`ALTER ROLE ${kind}_app LOGIN; CREATE ROLE fixture_incoming NOLOGIN; GRANT ${kind}_app TO fixture_incoming;`);
    await db.transaction(async (tx) => {
      await tx.exec('SET TRANSACTION READ ONLY');
      const role = (await tx.query(roleSql.replaceAll('__EXPECTED_APP_ROLE__', kind + '_app'))).rows[0].json_build_object;
      assert.equal(role.loginEnabled, true); assert.equal(role.hasInheritedRoleMemberships, false);
      assert.equal(Number(role.rolesThatInheritThisAppRoleCount), 1);
    });
    await db.exec(`ALTER ROLE ${kind}_app BYPASSRLS;`);
    await db.transaction(async (tx) => {
      await tx.exec('SET TRANSACTION READ ONLY');
      assert.equal((await tx.query(roleSql.replaceAll('__EXPECTED_APP_ROLE__', kind + '_app'))).rows[0].json_build_object.bypassRls, true);
    });
    // Fixture history only in ephemeral test engine. The inspection SQL itself never creates it.
    await db.exec('CREATE TABLE public._prisma_migrations (migration_name text,checksum text,finished_at timestamptz,rolled_back_at timestamptz)');
    await db.transaction(async (tx) => {
      await tx.exec('SET TRANSACTION READ ONLY');
      assert.deepEqual((await tx.query(history)).rows[0].coalesce, []);
    });
    await assert.rejects(() => db.transaction(async (tx) => { await tx.exec('SET TRANSACTION READ ONLY'); await tx.exec("INSERT INTO public._prisma_migrations(migration_name) VALUES('never_committed')"); }), (e) => e.code === '25006');
    console.log('PASS ' + kind.toUpperCase() + ': exact catalog/runtime/history/app-role SQL, safe/NOLOGIN/absent/elevated roles and inheritance direction, read-only write rejection (ephemeral PostgreSQL only)');
  } finally { await db.close(); }
}
