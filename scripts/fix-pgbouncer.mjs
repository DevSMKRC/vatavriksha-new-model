// Minimal local .env edit. Backs up .env (gitignored). Modifies ONLY UAM_DATABASE_URL + VVFT_DATABASE_URL.
// Adds pgbouncer=true&connection_limit=1 (append & if params exist). Preserves user/pass/host/ref/db. No printing. No DIRECT_URL change. No migration/role.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';

const ENV = '.env';
const ts = new Date().toISOString().replace(/[:.]/g, '-');
copyFileSync(ENV, `.env.bak.${ts}`); // gitignored backup; not printed

let lines = readFileSync(ENV, 'utf8').split(/\r?\n/);
const keys = ['UAM_DATABASE_URL', 'VVFT_DATABASE_URL'];

for (const k of keys) {
  const idx = lines.findIndex((x) => x.startsWith(k + '='));
  if (idx === -1) { console.error(`STOP: ${k} not found`); process.exit(1); }
  const raw = lines[idx].slice(k.length + 1);
  // split off any inline comment after value (preserve value only; dotenv would strip it anyway)
  let value = raw.trim();
  // extract leading URL token (stop at whitespace+ '#')
  const hashAt = value.search(/\s#/);
  let comment = '';
  if (hashAt !== -1) { comment = value.slice(hashAt); value = value.slice(0, hashAt).trim(); }

  let u;
  try { u = new URL(value); } catch { console.error(`STOP: ${k} unparseable`); process.exit(1); }
  // preserve user/pass/host/port/path + existing params; add pgbouncer + connection_limit
  u.searchParams.set('pgbouncer', 'true');
  u.searchParams.set('connection_limit', '1');
  const rebuilt = u.toString();
  lines[idx] = `${k}=${rebuilt}${comment}`;
}

writeFileSync(ENV, lines.join('\n'));
console.log(`edited ONLY ${keys.join(' + ')}; pgbouncer=true&connection_limit=1; backup .env.bak.${ts}; preserved credentials/hosts/refs; no DIRECT_URL change; nothing printed.`);
