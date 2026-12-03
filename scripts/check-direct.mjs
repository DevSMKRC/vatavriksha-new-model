// Non-secret direct-URL readiness for Prisma migrations. SELECT 1 only. No URLs printed. No migration.
import { createRequire } from 'node:module';
import { config as loadDotenv } from 'dotenv';
loadDotenv(); loadDotenv({ path: '../.env' });
const require = createRequire(import.meta.url);

async function direct(label, clientPath, url) {
  const port5432 = (() => { try { return new URL(url).port === '5432' || (new URL(url).port === '' && !url.includes(':6543')); } catch { return false; } })();
  if (!url) { console.log(`FAIL ${label}: no url`); return false; }
  try {
    const { PrismaClient } = require(clientPath);
    const p = new PrismaClient({ datasourceUrl: url });
    await p.$queryRawUnsafe('SELECT 1 as ok');
    await p.$disconnect();
    console.log(`OK   ${label}: SELECT 1; port5432=${url.includes(':5432')}`);
    return true;
  } catch (e) {
    const code = e?.errorCode ?? e?.code ?? '';
    let msg = e?.message ? String(e.message).replace(/\n+/g, ' ').trim() : '';
    // redact credentials + hostnames
    msg = msg.replace(/postgresql:\/\/[^\s@]*@/g, 'postgresql://***@').replace(/postgresql:\/\/\S+/g, 'postgresql://***')
      .replace(/\b[a-z0-9-]*\.supabase\.co\b/gi, '***').replace(/\b[a-z0-9-]*\.supabase\.com\b/gi, '***').replace(/\b[a-z0-9-]*pooler[a-z0-9.-]*\b/gi, '***');
    const keys = e && typeof e === 'object' ? Object.keys(e).join(',') : '';
    console.log(`FAIL ${label}: ${e?.constructor?.name ?? 'Error'}${code ? '[' + code + ']' : ''} ${msg || '(no message)'} keys=${keys}; port5432=${url.includes(':5432')}`);
    return false;
  }
}

const uam = await direct('UAM_DIRECT_URL', '../backend/generated/uam-client', process.env.UAM_DIRECT_URL);
const vvft = await direct('VVFT_DIRECT_URL', '../backend/generated/vvft-client', process.env.VVFT_DIRECT_URL);
console.log('BOTH DIRECT READY FOR PRISMA MIGRATIONS?', uam && vvft && process.env.UAM_DIRECT_URL.includes(':5432') && process.env.VVFT_DIRECT_URL.includes(':5432'));
