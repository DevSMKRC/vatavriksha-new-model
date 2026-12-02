// Non-secret connectivity probe: SELECT 1. No URLs printed.
import { createRequire } from 'node:module';
import { config as loadDotenv } from 'dotenv';
loadDotenv(); loadDotenv({ path: '../.env' });
const require = createRequire(import.meta.url);

async function probe(label, clientPath, url) {
  if (!url) { console.log(`SKIP ${label}: no url`); return; }
  try {
    const { PrismaClient } = require(clientPath);
    const p = new PrismaClient({ datasourceUrl: url });
    await p.$queryRawUnsafe('SELECT 1 as ok');
    await p.$disconnect();
    console.log(`OK   ${label}: SELECT 1`);
  } catch (e) { console.log(`FAIL ${label}: ${e?.message ? String(e.message).split('\n')[0] : 'unknown'}`); }
}

await probe('UAM_DATABASE_URL', '../backend/generated/uam-client', process.env.UAM_DATABASE_URL);
await probe('UAM_DIRECT_URL', '../backend/generated/uam-client', process.env.UAM_DIRECT_URL);
await probe('VVFT_DATABASE_URL', '../backend/generated/vvft-client', process.env.VVFT_DATABASE_URL);
await probe('VVFT_DIRECT_URL', '../backend/generated/vvft-client', process.env.VVFT_DIRECT_URL);
