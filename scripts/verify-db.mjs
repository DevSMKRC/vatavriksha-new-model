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
      const rows = await prisma.$queryRawUnsafe('SELECT COUNT(*)::int AS n FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL');
      migrations = rows?.[0]?.n ?? null;
    } catch { /* table not present yet */ }
    await prisma.$disconnect();
    console.log(`OK   ${label}: connected; applied migrations=${migrations ?? 'unknown'}`);
    return true;
  } catch (err) {
    let msg = err?.message ? String(err.message).replace(/\n+/g, ' ').trim() : 'unknown error';
    msg = msg.replace(/postgresql:\/\/[^\s@]*@/g, 'postgresql://***@').replace(/postgresql:\/\/\S+/g, 'postgresql://***')
      .replace(/\b[a-z0-9-]*\.supabase\.co\b/gi, '***').replace(/\b[a-z0-9-]*\.supabase\.com\b/gi, '***').replace(/\b[a-z0-9-]*pooler[a-z0-9.-]*\b/gi, '***');
    const code = err?.errorCode ?? err?.code ?? '';
    console.log(`FAIL ${label}: ${err?.constructor?.name ?? 'Error'}${code ? '[' + code + ']' : ''} ${msg}`);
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
