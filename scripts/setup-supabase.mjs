// Supabase two-project setup. PS-version independent (Windows PowerShell 5.1 safe; no `psql`).
// PRD §6. No secrets printed. Requires CLI auth (`npx supabase login`). No-duplicate check. No paid size/HA.
// **Creation requires `--confirm-create`.** Org + region params.
// Creates vvft-uam + vvft-family-tree in ap-south-1 (Mumbai), generates DB passwords, writes local .env (gitignored),
// fetches keys, constructs pooled + direct URLs, prints next steps. Does NOT auto-apply migrations/roles here.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, appendFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ORG = process.argv.find((a) => a.startsWith('--org='))?.split('=')[1] ?? 'lovovcktwctymehywqgc';
const REGION = process.argv.find((a) => a.startsWith('--region='))?.split('=')[1] ?? 'ap-south-1';
const CONFIRM = process.argv.includes('--confirm-create');
const UAM = 'vvft-uam';
const VVFT = 'vvft-family-tree';

const VALID_REGIONS = ['ap-east-1','ap-northeast-1','ap-northeast-2','ap-south-1','ap-southeast-1','ap-southeast-2','ca-central-1','eu-central-1','eu-central-2','eu-north-1','eu-west-1','eu-west-2','eu-west-3','sa-east-1','us-east-1','us-east-2','us-west-1','us-west-2'];
if (!VALID_REGIONS.includes(REGION)) { console.error(`Region ${REGION} invalid. Mumbai=ap-south-1.`); process.exit(1); }

const root = resolve(process.cwd());
const npx = 'npx'; // shell:true on Windows resolves npx.cmd; generated secrets are alphanumeric
const secret = (n) => randomBytes(n).toString('base64').replace(/[+/=]/g, '').slice(0, n);
const key32 = () => randomBytes(32).toString('base64');

function supa(args, opts = {}) {
  // sanitize: never rethrow raw error (it would print full command incl --db-password). No secret output.
  const safeArgs = args.map((a, i) => (args[i - 1] === '--db-password' ? '***' : a));
  try {
    return execFileSync(npx, ['supabase@latest', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32', ...opts });
  } catch (e) {
    const raw = String(e?.stdout ?? '');
    const tag = raw.match(/"_tag":"([^"]+)"/)?.[1] ?? '';
    let msg = '';
    try { msg = JSON.parse(raw).error?.message ?? ''; } catch { /* not json */ }
    // redact any generated secret values from message
    for (const a of args) { if (typeof a === 'string' && a.length >= 12) { msg = msg.split(a).join('***'); } }
    throw new Error(`supabase ${safeArgs.join(' ')} failed${tag ? ': ' + tag : ''}${msg ? ' — ' + msg : ''}`);
  }
}

// 1) verify CLI auth (not printing token)
try { supa(['orgs', 'list']); } catch (e) { console.error('Supabase CLI not authenticated. Run `npx supabase login`.'); process.exit(1); }

// 2) no-duplicate check
let projects = [];
try { projects = JSON.parse(supa(['projects', 'list', '--output-format', 'json'])).projects ?? []; } catch { projects = []; }
const exists = (name) => projects.some((p) => p.name === name && p.organization_id === ORG);

console.log(`org=${ORG} region=${REGION} existing ${UAM}=${exists(UAM)} ${VVFT}=${exists(VVFT)}`);
if (!CONFIRM) { console.error('CONFIRMATION REQUIRED: re-run with --confirm-create to create paid/irreversible projects.'); process.exit(2); }

// 3) create (idempotent; no --size, no --high-availability, no secret echo; db password via arg not printed)
const uamDbPass = secret(24);
const vvftDbPass = secret(24);
if (exists(UAM)) { console.log(`skip create ${UAM}`); } else { supa(['projects', 'create', UAM, '--org-id', ORG, '--region', REGION, '--db-password', uamDbPass, '--yes']); console.log(`created ${UAM}`); }
if (exists(VVFT)) { console.log(`skip create ${VVFT}`); } else { supa(['projects', 'create', VVFT, '--org-id', ORG, '--region', REGION, '--db-password', vvftDbPass, '--yes']); console.log(`created ${VVFT}`); }

// 4) fetch refs + keys (not printed)
function listProjects() { try { return JSON.parse(supa(['projects', 'list', '--output-format', 'json'])).projects ?? []; } catch { return []; } }
function apiKeys(ref) { try { const out = supa(['projects', 'api-keys', '--project-ref', ref, '--output-format', 'json']); const j = JSON.parse(out); return Array.isArray(j) ? j : (j.keys ?? []); } catch { return []; } }

const list = listProjects();
const find = (name) => list.find((p) => p.name === name && p.organization_id === ORG);

function projectEnv(prefix, proj, dbPass, appPass) {
  if (!proj) { console.log(`WARN ${prefix}: project not found yet; fill .env manually`); return ''; }
  const ref = proj.ref ?? proj.id;
  const host = proj.database?.host ?? `db.${ref}.supabase.co`;
  const keys = apiKeys(ref);
  const anon = keys.find((k) => k.name === 'anon' || k.type === 'anon')?.api_key ?? '';
  const service = keys.find((k) => k.name === 'service_role' || k.type === 'service_role')?.api_key ?? '';
  const poolerHost = `aws-0-${REGION}.pooler.supabase.com`; // Supabase pooler; verify per project in dashboard
  const supabaseUrl = `https://${ref}.supabase.co`;
  // app-role password for runtime; `postgres`+dbPass for direct/migrations
  const appDbUrl = `postgresql://${prefix.toLowerCase()}_app.${ref}:${appPass}@${poolerHost}:6543/postgres?pgbouncer=true&connection_limit=1`;
  const directUrl = `postgresql://postgres.${ref}:${dbPass}@${host}:5432/postgres`;
  return [
    `${prefix}_SUPABASE_URL=${supabaseUrl}`,
    `${prefix}_SUPABASE_ANON_KEY=${anon}`,
    `${prefix}_SUPABASE_SERVICE_ROLE_KEY=${service}`,
    `${prefix}_DATABASE_URL=${appDbUrl}`,
    `${prefix}_DIRECT_URL=${directUrl}`,
    `${prefix}_APP_DB_PASSWORD=${appPass}`,
    ``,
  ].join('\n');
}

const envPath = resolve(root, '.env');
if (!existsSync(envPath)) { try { copyFileSync(resolve(root, '.env.example'), envPath); } catch { writeFileSync(envPath, ''); } }

const uamAppPass = secret(24);
const vvftAppPass = secret(24);
const block = `\n# --- generated by setup-supabase.mjs (gitignored; NOT echoed; NOT committed; rotate if exposed) ---\n`
  + projectEnv('UAM', find(UAM), uamDbPass, uamAppPass)
  + projectEnv('VVFT', find(VVFT), vvftDbPass, vvftAppPass)
  + `SESSION_SECRET=${secret(32)}\nENCRYPTION_KEY=${key32()}\nJOB_WORKER_SECRET=${secret(32)}\nVERCEL_CRON_SECRET=${secret(32)}\n`
  + `# NOTE: pooled host aws-0-${REGION}.pooler.supabase.com + role.<ref> assumed; VERIFY pooler + set app-role password (below) then run migrations.\n`;
appendFileSync(envPath, block);

console.log('.env updated (gitignored). No secrets printed.');
console.log('Project refs:');
for (const name of [UAM, VVFT]) { const p = find(name); console.log(`  ${name}: ref=${p ? (p.ref ?? p.id) : '(not found; check `npx supabase projects list`)'}`); }
console.log('\nNext (explicit):');
console.log('1) Verify .env URLs + pooler host + anon/service_role filled (not echoed).');
console.log('2) npx prisma generate ... ; npx prisma migrate deploy ... (UAM_DIRECT_URL / VVFT_DIRECT_URL)');
console.log('3) node scripts/setup-app-roles.mjs   (app-role passwords from .env; NOBYPASSRLS; no psql)');
console.log('4) node scripts/verify-db.mjs');
console.log('5) GET /api/health');
