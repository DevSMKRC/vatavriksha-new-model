// Inspect VVFT RLS policies (no secrets printed). No data change. No service-role. vvft_app. No production data.
import { createRequire } from 'node:module';
import { config as loadDotenv } from 'dotenv';
loadDotenv(); loadDotenv({ path: '../.env' });
const require = createRequire(import.meta.url);
const { PrismaClient } = require('../backend/generated/vvft-client');
const p = new PrismaClient();
const policies = await p.$queryRawUnsafe(`SELECT schemaname, tablename, policyname, cmd, roles::text, qual IS NOT NULL AS has_using, with_check IS NOT NULL AS has_with_check FROM pg_policies WHERE schemaname='public' ORDER BY tablename, policyname`);
const rls = await p.$queryRawUnsafe(`SELECT relname AS table, relrowsecurity AS rls_enabled FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY relname`);
const roles = await p.$queryRawUnsafe(`SELECT rolname, rolbypassrls FROM pg_roles WHERE rolname IN ('vvft_app','uam_app','anon','authenticated','service_role','postgres')`);
console.log(JSON.stringify({ rls, policies, roles }, null, 1));
await p.$disconnect();
