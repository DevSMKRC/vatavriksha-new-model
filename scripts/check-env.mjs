// Non-secret .env presence + structural check. Never prints values.
import { readFileSync } from 'node:fs';

const s = readFileSync('.env', 'utf8');
const env = {};
for (const line of s.split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (!m) continue;
  let v = m[2].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  env[m[1]] = v;
}

const keys = [
  'UAM_SUPABASE_URL', 'UAM_SUPABASE_ANON_KEY', 'UAM_SUPABASE_SERVICE_ROLE_KEY', 'UAM_DATABASE_URL', 'UAM_DIRECT_URL', 'UAM_APP_DB_PASSWORD',
  'VVFT_SUPABASE_URL', 'VVFT_SUPABASE_ANON_KEY', 'VVFT_SUPABASE_SERVICE_ROLE_KEY', 'VVFT_DATABASE_URL', 'VVFT_DIRECT_URL', 'VVFT_APP_DB_PASSWORD',
];

let ok = true;
for (const k of keys) {
  const v = env[k] || '';
  const real = v.length > 0 && !v.startsWith('#');
  if (!real) ok = false;
  console.log(k, real ? `set len=${v.length}` : 'MISSING/empty');
}

for (const k of ['UAM_DATABASE_URL', 'UAM_DIRECT_URL', 'VVFT_DATABASE_URL', 'VVFT_DIRECT_URL']) {
  const v = env[k] || '';
  if (v) {
    console.log(k, 'scheme=' + v.slice(0, 11), 'pooled6543=' + v.includes(':6543'), 'direct5432=' + v.includes(':5432'), 'pgbouncer=' + v.includes('pgbouncer=true'));
  }
}

const placeholder = keys.some((k) => (env[k] || '').includes('<') && (env[k] || '').includes('>'));
console.log('ALL REQUIRED SET?', ok);
console.log('no angle-bracket placeholder', !placeholder);
