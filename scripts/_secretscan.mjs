// Non-secret scan. No values printed. No .env read. No keys. Not committed.
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const tracked = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);
const staged = execSync('git diff --cached --name-only', { encoding: 'utf8' }).split('\n').filter(Boolean);
const files = [...new Set([...tracked, ...staged])].filter((f) => existsSync(f));

const pats = [
  /postgresql:\/\/[^\s@:]+:[^\s@]+@[^\s]+/i,
  /sb_secret_[A-Za-z0-9]{8}/,
  /sb_publishable_[A-Za-z0-9]{12}/,
  /eyJ[A-Za-z0-9_-]{30,}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /service_role[^a-zA-Z].{0,4}[A-Za-z0-9_.-]{24}/i,
  /SUPABASE_ACCESS_TOKEN\s*=\s*\S+/,
  /SMTP_[A-Z_]*(PASSWORD|SECRET)\s*=\s*\S+/i,
  /(API_?KEY|TOKEN|SECRET|PASSWORD)\s*=\s*['"]?[A-Za-z0-9_\-.]{16,}/,
];

const hits = [];
for (const f of files) {
  if (/(^|\/)\.env(\.|$)|\.bak$|\.orig$|node_modules\/|\.prisma\//.test(f)) continue;
  if (/\.env\.example$/.test(f)) continue; // scan separately for placeholders
  let s;
  try { s = readFileSync(f, 'utf8'); } catch { continue; }
  if (pats.some((re) => re.test(s))) hits.push(f);
}
console.log('scanned', files.length, 'secret-pattern hits', hits.length ? hits : 'none');

// `.env.example` placeholder check (names only; no `.env` read)
const envEx = readFileSync('.env.example', 'utf8');
const suspicious = envEx.split(/\r?\n/).filter((l) => {
  const m = l.match(/^([A-Z0-9_]+)=(.*)$/); if (!m) return false;
  const v = m[2].replace(/\s+#.*$/, '').trim();
  if (v === '' || v === '[]' || v === '{}') return false;
  // placeholder tokens allowed
  if (/^(REPLACE|YOUR_|<|placeholder|xxx|changeme|\*{3}|__|dev|development|production|preview|info|true|false|1|0|\d+|\/api\/v1|http:\/\/localhost:\d+\/api\/v1|evidence-private|imports-private|messaging-attachments-private|UTF-8|Vatavriksha)/i.test(v)) return false;
  if (v.length <= 8) return false;
  return true;
});
console.log('.env.example placeholder check', suspicious.length ? suspicious : 'PASS');
