// Deep, NON-SECRET diagnostic for failing *_DIRECT_URL. No URLs/passwords/keys/tokens printed. No .env change. No migration. No roles.
// Checks: dotenv loading, datasourceUrl passed, schema datasource + directUrl, SSL, DNS, TCP, TLS, nested Prisma error (sanitized).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { config as loadDotenv } from 'dotenv';
import dns from 'node:dns';
import net from 'node:net';
import tls from 'node:tls';

loadDotenv(); loadDotenv({ path: '../.env' });
const require = createRequire(import.meta.url);

const SECRET_PATTERNS = [
  /postgresql:\/\/[^\s@]*@/gi, /postgresql:\/\/\S+/gi,
  /password=\S+/gi, /PGPASSWORD=\S+/gi, /:\/\/[^/@\s]+:[^/@\s]+@/gi,
  /sb_(secret|service_role|anon)_\S+/gi, /eyJ[A-Za-z0-9._-]+/gi, // JWT
  /\b[a-z0-9-]*\.supabase\.co\b/gi, /\b[a-z0-9-]*\.supabase\.com\b/gi, /\b[a-z0-9-]*pooler[a-z0-9.-]*\b/gi, /\bdb\.[a-z0-9]+\.supabase\.co\b/gi, // hostnames
];
function sanitize(s) { let x = String(s ?? ''); for (const re of SECRET_PATTERNS) x = x.replace(re, '***'); return x.slice(0, 300); }

function safeUrlInfo(url) {
  try {
    const u = new URL(url);
    return {
      scheme: u.protocol.replace(':', ''),
      port: u.port || '(default)',
      port5432: u.port === '5432' || u.port === '',
      port6543: u.port === '6543',
      hasUsername: !!u.username,
      hasPassword: !!u.password,
      hostnamePresent: !!u.hostname,
      hostnameIsPooler: u.hostname.includes('pooler'),
      hostnameIsSupabaseDirect: /^db\..*\.supabase\.co$/.test(u.hostname),
      pathname: u.pathname === '/' ? '(root)' : '(set)',
      sslmode: u.searchParams.get('sslmode') ?? '(unset)',
      pgbouncer: u.searchParams.get('pgbouncer') ?? '(unset)',
      urlLength: url.length,
    };
  } catch { return { parseError: true, urlLength: url?.length ?? 0 }; }
}

function schemaInfo(schemaPath, urlEnv, directEnv) {
  const s = readFileSync(schemaPath, 'utf8');
  return {
    providerPostgresql: /provider\s*=\s*"postgresql"/.test(s),
    urlEnv: new RegExp(`url\\s*=\\s*env\\("${urlEnv}"\\)`).test(s),
    directUrlEnv: new RegExp(`directUrl\\s*=\\s*env\\("${directEnv}"\\)`).test(s),
  };
}

function dnsLookup(host) { return new Promise((res) => dns.lookup(host, (err, addr, fam) => res(err ? { dnsOk: false, dnsCode: err.code } : { dnsOk: true, family: fam }))); }
function tcpCheck(host, port, timeout = 5000) {
  return new Promise((res) => {
    const sock = new net.Socket(); let done = false; const fin = (r) => { if (!done) { done = true; sock.destroy(); res(r); } };
    sock.setTimeout(timeout);
    sock.once('connect', () => fin({ tcpOk: true }));
    sock.once('timeout', () => fin({ tcpOk: false, tcpCode: 'TIMEOUT' }));
    sock.once('error', (e) => fin({ tcpOk: false, tcpCode: e.code }));
    sock.connect(port, host);
  });
}
function tlsCheck(host, port, timeout = 6000) {
  return new Promise((res) => {
    let done = false; const fin = (r) => { if (!done) { done = true; try { sock.destroy(); } catch {} res(r); } };
    const sock = tls.connect({ host, port, servername: host, rejectUnauthorized: false }, () => fin({ tlsOk: true, authorized: sock.authorized }));
    sock.setTimeout(timeout, () => fin({ tlsOk: false, tlsCode: 'TIMEOUT' }));
    sock.once('error', (e) => fin({ tlsOk: false, tlsCode: e.code }));
  });
}

function collectError(e) {
  const own = {}; for (const k of Object.getOwnPropertyNames(e)) { try { own[k] = typeof e[k] === 'string' ? sanitize(e[k]) : (typeof e[k] === 'number' || typeof e[k] === 'boolean' ? e[k] : undefined); } catch {} }
  return {
    name: e?.constructor?.name ?? e?.name, errorCode: e?.errorCode ?? undefined, code: e?.code ?? undefined, retryable: e?.retryable ?? undefined,
    messageSanitized: sanitize(e?.message ?? ''), cause: e?.cause ? collectError(e.cause) : undefined,
    ownKeys: Object.keys(e ?? {}).join(','), ownSafe: own,
  };
}

async function probe(label, envKey, clientPath, schemaPath, urlEnv, directEnv) {
  const url = process.env[envKey];
  const info = safeUrlInfo(url || '');
  const envLoaded = typeof url === 'string' && url.length > 0;
  const schema = schemaInfo(schemaPath, urlEnv, directEnv);
  console.log(`\n=== ${label} (${envKey}) ===`);
  console.log('dotenv loaded:', envLoaded, '| length:', url?.length ?? 0);
  console.log('datasourceUrl passed to Prisma:', !!url, '| schema:', JSON.stringify(schema));
  console.log('safe URL info:', JSON.stringify(info));

  if (!envLoaded) { console.log('RESULT: not loaded; cannot probe.'); return; }
  let host; let port = 5432;
  try { const u = new URL(url); host = u.hostname; port = u.port ? Number(u.port) : 5432; } catch { console.log('RESULT: invalid connection string (cannot parse).'); return; }

  const dnsR = await dnsLookup(host);
  console.log('DNS:', JSON.stringify(dnsR)); // no hostname/address printed
  let tcpR = { tcpOk: false, skipped: true }; let tlsR = { tlsOk: false, skipped: true };
  if (dnsR.dnsOk) { tcpR = await tcpCheck(host, port); console.log('TCP :' + port, JSON.stringify(tcpR)); if (tcpR.tcpOk) { tlsR = await tlsCheck(host, port); console.log('TLS', JSON.stringify(tlsR)); } }
  else { console.log('TCP: skipped (DNS failed)'); }

  // Prisma probe (exact + sslmode=require variant), non-printing; NOT modifying .env
  let prismaErr = null; let prismaOk = false;
  try {
    const { PrismaClient } = require(clientPath);
    const p = new PrismaClient({ datasourceUrl: url });
    await p.$queryRawUnsafe('SELECT 1 as ok'); await p.$disconnect(); prismaOk = true;
  } catch (e) { prismaErr = collectError(e); }
  let prismaSslOk = false;
  try {
    const { PrismaClient } = require(clientPath);
    const u2 = new URL(url); u2.searchParams.set('sslmode', 'require');
    const p2 = new PrismaClient({ datasourceUrl: u2.toString() });
    await p2.$queryRawUnsafe('SELECT 1 as ok'); await p2.$disconnect(); prismaSslOk = true;
  } catch { /* ignore */ }

  console.log('Prisma SELECT 1 (exact):', prismaOk);
  console.log('Prisma SELECT 1 (transient +sslmode=require, .env unchanged):', prismaSslOk);
  if (prismaErr) console.log('Prisma error (sanitized):', JSON.stringify(prismaErr, null, 1));

  // likely cause classification
  let likely;
  if (!envLoaded) likely = 'ENV_NOT_LOADED';
  else if (info.parseError || !info.scheme) likely = 'CONNECTION_STRING_CONFIGURATION';
  else if (!dnsR.dnsOk) likely = 'DNS';
  else if (!tcpR.tcpOk) likely = 'NETWORK/FIREWALL';
  else if (!tlsR.tlsOk) likely = 'SSL/TLS';
  else if (prismaOk || prismaSslOk) likely = prismaOk ? 'OK' : 'SSL_MODE (transient sslmode=require worked)';
  else if (!prismaErr?.errorCode && !prismaErr?.messageSanitized) likely = 'AUTHENTICATION_OR_PRISMA_INIT (no message/errorCode from Prisma; verify role + password + exact URL; cannot confirm without printing)';
  else likely = `PRISMA_INIT:${prismaErr?.errorCode ?? ''} ${prismaErr?.messageSanitized ?? ''}`.trim();
  console.log('LIKELY CAUSE:', likely);
}

await probe('UAM', 'UAM_DIRECT_URL', '../backend/generated/uam-client', 'prisma/uam/schema.prisma', 'UAM_DATABASE_URL', 'UAM_DIRECT_URL');
await probe('VVFT', 'VVFT_DIRECT_URL', '../backend/generated/vvft-client', 'prisma/vvft/schema.prisma', 'VVFT_DATABASE_URL', 'VVFT_DIRECT_URL');
