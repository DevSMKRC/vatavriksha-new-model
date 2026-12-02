// Create `vvft-family-tree` on FREE plan, no secret printing, no `.env` overwrite, no api-keys, no migration.
// Generated `postgres` password is written to a NEW gitignored file (not printed, not committed, `.env` untouched).
// No `--size`, no `--high-availability`. Requires slot available + user authorization (this script is run only on request).
//   node scripts/create-vvft-family-tree.mjs
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ORG = 'lovovcktwctymehywqgc';
const REGION = 'ap-south-1'; // Mumbai; FREE plan; no paid size
const NAME = 'vvft-family-tree';
const npx = 'npx';
const shell = process.platform === 'win32';

const dbPassword = randomBytes(24).toString('base64').replace(/[+/=]/g, '').slice(0, 24);
let created;
try {
  created = execFileSync(npx, ['supabase@latest', 'projects', 'create', NAME, '--org-id', ORG, '--region', REGION, '--db-password', dbPassword, '--yes'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell });
} catch (e) {
  let msg = ''; try { msg = JSON.parse(String(e?.stdout ?? '')).error?.message ?? ''; } catch { /* not json */ }
  msg = msg.split(dbPassword).join('***');
  console.error(`FAIL create ${NAME}: ${msg || 'unknown error'}`);
  process.exit(1);
}

// find ref (no secrets printed)
let ref = '';
try {
  const list = JSON.parse(execFileSync(npx, ['supabase@latest', 'projects', 'list', '--output-format', 'json'], { encoding: 'utf8', shell }));
  ref = (list.projects ?? []).find((p) => p.name === NAME && p.organization_id === ORG)?.ref ?? '';
} catch { /* ignore */ }

// write generated secret to NEW gitignored file; NOT `.env`; NOT printed
const outPath = resolve(process.cwd(), '.env.vvft-family-tree.local');
const body = [
  `# generated; gitignored; NOT committed; NOT printed; merge into .env locally after verifying; NOT chat`,
  `VVFT_PROJECT_REF=${ref}`,
  `VVFT_DB_PASSWORD=${dbPassword}`,
  `# candidate (VERIFY host + role before use):`,
  `# VVFT_DIRECT_URL=postgresql://postgres.${ref}:<VVFT_DB_PASSWORD>@db.${ref}.supabase.co:5432/postgres`,
  `# VVFT_DATABASE_URL=postgresql://vvft_app.${ref}:<VVFT_APP_DB_PASSWORD>@aws-0-${REGION}.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1`,
  ``,
].join('\n');
writeFileSync(outPath, body, { encoding: 'utf8' });

console.log(`created ${NAME} (ref=${ref || '(check `npx supabase projects list`)'}; region=${REGION}; FREE)`);
console.log(`generated DB password written to ${outPath} (gitignored); NOT echoed; NOT committed; .env NOT overwritten; no api-keys run.`);
console.log('Next: rotate/copy keys from dashboard locally; verify pooler + URLs; reset DB pw if needed; do NOT apply migrations until verified.');
