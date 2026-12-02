// Fix inverted pooled/direct connection URLs in local .env. PRD §26. No secrets printed. No migration.
// Requirement: *_DIRECT_URL direct :5432 ; *_DATABASE_URL Transaction Pooler :6543 + pgbouncer=true&connection_limit=1 ;
// pooler hostname taken from existing .env (NOT guessed) ; preserve username/password/ref/db ; scheme postgresql.
// Backs up .env to .env.bak.<ts> (gitignored). Only rewrites the 4 URL lines; leaves everything else intact.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';

const ENV = '.env';
const ts = new Date().toISOString().replace(/[:.]/g, '-');
copyFileSync(ENV, `.env.bak.${ts}`); // backup (gitignored .env.*); not printed

let lines = readFileSync(ENV, 'utf8').split(/\r?\n/);
const get = (k) => { const l = lines.find((x) => x.startsWith(k + '=')); if (!l) return null; return l.slice(k.length + 1); };

function parse(u) { try { return new URL(u); } catch { return null; } }

function build(targetKey, otherKey, mode) {
  // targetKey currently wrong-port URL; otherKey currently wrong-port URL (other project-part). preserve target's user/pass.
  const cur = parse(get(targetKey) || '');
  const other = parse(get(otherKey) || '');
  if (!cur || !cur.username || !cur.password) { console.error(`STOP ${targetKey}: cannot parse existing URL or missing credentials`); process.exit(1); }
  const user = encodeURIComponent(decodeURIComponent(cur.username));
  const pass = encodeURIComponent(decodeURIComponent(cur.password));
  const db = (cur.pathname && cur.pathname !== '/') ? cur.pathname.replace(/^\//, '') : 'postgres';

  if (mode === 'direct') {
    // direct host from `other` (currently mislabeled direct/pooled) : choose non-pooler host; else keep cur host
    const host = (other && !other.hostname.includes('pooler')) ? other.hostname : cur.hostname;
    const u = `postgresql://${user}:${pass}@${host}:5432/${db}`;
    return u;
  }
  // pooled transaction pooler host from `other` if pooler; else cur; do NOT guess
  const pooler = (other && other.hostname.includes('pooler')) ? other.hostname : cur.hostname;
  if (!pooler.includes('pooler')) { console.error(`STOP ${targetKey}: pooler hostname not found in .env (not guessing; check Supabase dashboard Connection pooling)`); process.exit(1); }
  const u = `postgresql://${user}:${pass}@${pooler}:6543/${db}?pgbouncer=true&connection_limit=1`;
  return u;
}

function setLine(k, v) {
  const idx = lines.findIndex((x) => x.startsWith(k + '='));
  const line = `${k}=${v}`;
  if (idx === -1) lines.push(line); else lines[idx] = line;
}

for (const p of ['UAM', 'VVFT']) {
  // currently inverted; `${p}_DATABASE_URL` holds direct :5432, `${p}_DIRECT_URL` holds pooler :6543
  const pooled = build(`${p}_DATABASE_URL`, `${p}_DIRECT_URL`, 'pooled');   // user/pass from current `${p}_DATABASE_URL`
  const direct = build(`${p}_DIRECT_URL`, `${p}_DATABASE_URL`, 'direct');   // user/pass from current `${p}_DIRECT_URL`
  setLine(`${p}_DATABASE_URL`, pooled);
  setLine(`${p}_DIRECT_URL`, direct);
}

writeFileSync(ENV, lines.join('\n'));
console.log(`rewrote 4 URL lines; backup .env.bak.${ts}; nothing printed; no migration.`);
