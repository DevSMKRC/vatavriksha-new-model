// Verify connectivity to both Supabase projects + applied migrations.
// Run after `prisma migrate deploy`. No secrets printed.
//   node scripts/verify-db.mjs
import { createRequire } from 'node:module';
import { config as loadDotenv } from 'dotenv';

// Load local .env (gitignored). No secrets printed.
loadDotenv(); loadDotenv({ path: '../.env' });

const require = createRequire(import.meta.url);

function pick(env) {
  return process.env[env] || '';
}

async function check(label, clientPath, databaseUrl) {
  if (!databaseUrl) {
    console.log(`SKIP ${label}: no connection string`);
    return false;
  }
  try {
    const { PrismaClient } = require(clientPath);
    const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
    await prisma.$queryRawUnsafe('SELECT 1 as ok');
    // count applied migrations if table exists
    let migrations = null;
    try {
      const rows = await prisma.$queryRawUnsafe('SELECT COUNT(*)::int AS n FROM _prisma_migrations');
      migrations = rows?.[0]?.n ?? null;
    } catch { /* table not present yet */ }
    await prisma.$disconnect();
    console.log(`OK   ${label}: connected; applied migrations=${migrations ?? 'unknown'}`);
    return true;
  } catch (err) {
    console.log(`FAIL ${label}: ${err?.message ? String(err.message).split('\n')[0] : 'unknown error'}`);
    return false;
  }
}

const uamUrl = pick('UAM_DATABASE_URL');
const vvftUrl = pick('VVFT_DATABASE_URL');

const [uamOk, vvftOk] = await Promise.all([
  check('UAM', '../backend/generated/uam-client', uamUrl),
  check('VVFT', '../backend/generated/vvft-client', vvftUrl),
]);

if (!uamOk || !vvftOk) process.exit(1);
