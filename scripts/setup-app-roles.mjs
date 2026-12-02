// App-role setup WITHOUT psql. Uses generated Prisma clients (postgres/direct connection).
// Mirrors scripts/setup-app-roles.sql. No secrets printed. Role names are constants; passwords read from env (not printed).
// Order: run AFTER `prisma migrate deploy` OR standalone (this script also CREATE ROLE IF NOT EXISTS).
//   node scripts/setup-app-roles.mjs
// env per project (read from .env via dotenv if available): UAM_DIRECT_URL + UAM_APP_DB_PASSWORD ; VVFT_DIRECT_URL + VVFT_APP_DB_PASSWORD
import { createRequire } from 'node:module';
import { config as loadDotenv } from 'dotenv';

loadDotenv(); loadDotenv({ path: '../.env' });

const require = createRequire(import.meta.url);

function esc(s) { return String(s ?? '').replace(/'/g, "''"); }

async function setup(clientPath, directUrl, role, password) {
  if (!directUrl) { console.log(`SKIP ${role}: no direct URL`); return; }
  if (!password) { console.log(`SKIP ${role}: no app password env`); return; }
  const { PrismaClient } = require(clientPath);
  const prisma = new PrismaClient({ datasourceUrl: directUrl });
  const stmts = [
    `DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${role}') THEN CREATE ROLE ${role} NOLOGIN; END IF; END$$;`,
    `ALTER ROLE ${role} WITH LOGIN PASSWORD '${esc(password)}'`,
    `ALTER ROLE ${role} NOBYPASSRLS`,
    `GRANT USAGE ON SCHEMA public TO ${role}`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${role}`,
    `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${role}`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${role}`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${role}`,
    // do not grant on _prisma_migrations
    `DO $$ BEGIN IF EXISTS (SELECT FROM pg_tables WHERE schemaname='public' AND tablename='_prisma_migrations') THEN REVOKE ALL ON _prisma_migrations FROM ${role}; END IF; END$$;`,
  ];
  try {
    for (const sql of stmts) { await prisma.$executeRawUnsafe(sql); }
    console.log(`OK ${role}: created/ensured, LOGIN set, NOBYPASSRLS, grants applied`);
  } catch (e) {
    console.log(`FAIL ${role}: ${e?.message ? String(e.message).split('\n')[0] : 'unknown error'}`);
    throw e;
  } finally {
    await prisma.$disconnect();
  }
}

await Promise.allSettled([
  setup('../backend/generated/uam-client', process.env.UAM_DIRECT_URL, 'uam_app', process.env.UAM_APP_DB_PASSWORD),
  setup('../backend/generated/vvft-client', process.env.VVFT_DIRECT_URL, 'vvft_app', process.env.VVFT_APP_DB_PASSWORD),
]).then((r) => { if (r.some((x) => x.status === 'rejected')) process.exit(1); });
