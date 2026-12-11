# One-time GitHub Actions read-only database inspection

## Connection failures: fixed categories, not raw logs
After URL preflight, failures now report a fixed `code` plus `failedStep` (runtime role, existing-role catalog, schema catalog or migration history). Captured psql stderr is inspected only in memory, never printed/stored/attached. Authentication, pooler tenant/user, non-login/missing role, DNS/network/refusal/timeout, TLS, connection-limit, startup-parameter, permission and read-only-query failures are distinguished where recognizable. Unknown failures retain generic code; categories are evidence of the reported driver error, NOT proof of a root cause beyond that message. No username/host/password/SQL snippet is exported. Do not assume an authentication failure authorizes password reset: use existing role credentials securely or obtain separate production-role-change approval. Tenant/user failures require checking the provider connection format, not a migration. No SQL/grants/runtime configuration/workflow changes in this update.

23 offline guard/output tests (including private error canaries/stage labels) pass. Start a NEW manual workflow on updated main after merging, rather than rerunning an old source SHA. Existing current runtime issue still unresolved until a real successful restricted login occurs; prior successful metadata inspection used privileged credentials. No production database operations performed by this change.


## Existing application-role preflight (next manual run)
Successful read-only inspection established connectivity and expected table/column presence; it did NOT clear runtime privileges. The configured GitHub runtime connections reported bypass-RLS/table-owner/schema-CREATE and no usage of expected app role. This describes GitHub secrets, NOT automatically Vercel values. Do not deploy source requiring scoped roles or change usernames blindly.

The helper now uses its existing direct inspection connection for ONE additional fixed catalog SELECT per database: expected `uam_app` / `vvft_app` existence, LOGIN flag, super/BYPASSRLS/CREATEROLE/CREATEDB/replication, memberships inherited BY the app role, memberships inheriting FROM it (count only), public table/helper-schema ownership, schema privileges and table-SELECT count. It never reads passwords/pg_authid, prints other usernames or changes any role. `runtimeUsesExpectedAppRole` separately identifies whether runtime login itself is that expected role, without printing its actual name.

Disposition is conservative: APP_ROLE_MISSING, UNSAFE_OR_UNREVIEWED_ROLE_ATTRIBUTES, SCHEMA_USAGE_REVIEW_REQUIRED, NOLOGIN_ROLE_REQUIRES_APPROVED_LOGIN_CONFIGURATION, or EXISTING_LOGIN_CANDIDATE_NOT_AUTHENTICATED. The last is ONLY checked role attributes, NOT a login test/password verification/RLS behavior approval. A privileged role that is a MEMBER OF app role is not the same as app role inheriting a privileged role; test and report directions independently. Incoming membership count alone is not an app escalation.

After reviewed merge run a NEW manual inspection on updated main; no workflow edits or new secrets needed. Do not rerun an older source SHA. Share only sanitized summary/run URL. Runtime URLs may need existing restricted credentials entered securely by owner after inspection; Vercel Production changes, passwords/roles/RLS changes, migrations and production records still require explicit reviewed operation approval. This PR does NONE of those.

Verified offline:18 Python guard/output tests pass. Exact new role SQL also tested in independent ephemeral UAM/VVFT PostgreSQL engines with absent/NOLOGIN/LOGIN/elevated/incoming-membership fixtures and read-only transactions. That setup SQL is test-only, never invoked by the inspection workflow. No actual existing-role result is asserted until remote run executes. Full application tests not rerun (no app change); prior private source work remains excluded from this helper PR.


> **TLS diagnostic update:** failed preflight now reports all four fixed variable NAMES with safe statuses (TLS_PARAMETER_OK, MISSING_SSLMODE, BLANK_SSLMODE, DUPLICATE_SSLMODE, UNSUPPORTED_SSLMODE, MISSING_INPUT, SURROUNDING_WHITESPACE_OR_QUOTES, MALFORMED_URL). No values/modes/passwords/URLs are printed. Only flagged environment secrets need review; a TLS_PARAMETER_OK result does not validate credentials or connectivity. Still fails before SQL on any invalid input; no automatic TLS downgrade or URL rewrite. Start a NEW manual run on the updated branch after review/merge; re-running an older commit uses the old helper. Both new and old workflow use the same saved environment secrets. Existing checkout Node warning is unrelated and workflow YAML is intentionally unchanged.

> **Publication limitation:** Vercel Agent cannot create/update `.github/workflows/*` with its GitHub publishing token. This PR contains helpers/tests/docs ONLY. The tested workflow YAML is supplied separately as a download; repository owner must add `.github/workflows/database-readonly-inspection.yml` manually after reviewed helper publication. Do not alter app installation permissions; they cannot fix this token restriction. No workflow or database test has run. Main publication may trigger the existing unchanged-app Vercel deployment; no migration is part of this PR.



## What is ready / what is NOT
Inspection-only workflow `.github/workflows/database-readonly-inspection.yml` and standalone `scripts/readonly_inspection.py`,7 offline tests and2 real isolated PostgreSQL target tests. NO push/commit/workflow dispatch/deploy/DB connection/production mutation has occurred. Published through an inspection-only PR; not available for default-branch dispatch until merged. It never runs migrations, app routes, bootstrap, tests that mutate a real database or npm lifecycle scripts. It does not fix policies or certify production readiness.

## Your secure setup (do not send values in chat)

In the existing GitHub repository DevSMKRC/vatavriksha-new-model:
1. Open **Settings → Environments → New environment**; name it **database-inspection**. Configure environment branch restrictions and required reviewers if available under your GitHub plan/repository visibility. If required-reviewer protection unavailable, restrict access/branches and manually confirm exact inspected ref; no workflow runs automatically. Configure the environment BEFORE running (GitHub otherwise can create an unprotected empty environment).
2. Under that environment's **Environment secrets**, add these4 secrets with connection strings from your existing authorized credential store/Supabase configuration. Vercel's saved write-only Secrets are not automatically copied/recovered into GitHub; do not weaken them to Config or print them.
   - UAM_DATABASE_URL: existing RESTRICTED UAM runtime login, NOT owner.
   - VVFT_DATABASE_URL: existing RESTRICTED VVFT runtime login, NOT owner.
   - UAM_DIRECT_URL: existing UAM connection authorized to inspect catalogs/migration history, read-only use; broad runtime owner use prohibited.
   - VVFT_DIRECT_URL: equivalent existing VVFT catalog-inspection connection.
3. Under **Environment variables**, add `UAM_EXPECTED_PROJECT_REF` and `VVFT_EXPECTED_PROJECT_REF`. Independently verify these are the two intended distinct existing Supabase projects. Do not guess them from display names or database_name=postgres. URLs must match explicit expected refs (official direct hosts or project-ref pooler username), have nonempty credentials/database and explicit TLS sslmode=require/verify-ca/verify-full. Verify firewall/reachability to GitHub runner; never disable TLS to get a pass. verify-ca/full depend on runner trust configuration; unsupported custom URL connection parameters are not silently forwarded as SQL options.

No first Admin or test account needed for metadata inspection. No role/grant change is required/authorized by this workflow. If configured runtime is privileged or DB metadata permissions inadequate, report and stop rather than granting blanket permissions.

GitHub official source for menu paths/environment-secret and protection behavior: https://docs.github.com/en/enterprise-cloud@latest/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments

## Publishing and running (separate controlled action)

**This PR contains only inspection tooling; no application changes or new migrations.** To run workflow_dispatch through GitHub, GitHub requires the workflow be present on default branch. This repository's main branch also automatically triggers Vercel Production builds. Therefore publishing these files/main is NOT harmless and has NOT been done under the preparation authorization. Review exact files and separately arrange an explicitly approved publication/release strategy before any main merge. Do not overwrite dirty source, mass-upload the entire older cumulative ZIP, or claim Actions is configured just because package exists. All prior local hardening source remains uncommitted and is NOT automatically included by publishing this inspection-only workflow.

Only after reviewed publication and secure environment setup: **Actions → Database read-only inspection → Run workflow**, select reviewed branch/ref, tick confirmation, Run workflow. Approve environment job if configured. Trigger is manual ONLY; no push/pull_request/schedule/migration step. GitHub records an environment/deployment-history entry for jobs referencing an environment; this is NOT a Vercel app deployment.

Run instructions source: https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow

## Exact local helper tests (NO real credentials / NO database connection)
```sh
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s scripts -p 'readonly_inspection_test.py' -v
```
Expected7 PASS. Optional embedded SQL tests only in isolated in-memory PostgreSQL, no application URL consumed:
```sh
# Uses already approved package registry; installation outside application dependency/lock tree.
npm install --prefix /tmp/vvft-pg-tests --ignore-scripts --no-package-lock @electric-sql/pglite@0.6.3
PGLITE_MODULE_PATH=/tmp/vvft-pg-tests/node_modules/@electric-sql/pglite/dist/index.js node scripts/readonly-inspection-postgres-test.mjs
```
Expected UAM and VVFT PASS: exact query SQL parsed/executed, restricted-role metadata check and READ ONLY write prohibition asserted. Those tests initialize ephemeral schemas only; NOT existing Supabase tests and NOT a production execution command. Optional test dependency is not required on GitHub inspection runner.

## What executes in GitHub
- Token contents:read only; immutable pinned checkout action, persist-credentials:false; no install/build app scripts, PR trigger or execution of unreviewed remote SQL.
- Offline tests without credential environment; PostgreSQL client installed before secret-bearing step. No secret command arguments, env files, raw logs or artifacts uploaded.
- Python verifies4 URLs against2 independently supplied references before connecting. Only necessary libpq fields passed through child environment; inherited PGHOSTADDR/PGSERVICE/PGOPTIONS overrides not trusted.
- Fixed allowlisted SELECT statements only. Each psql invocation BEGIN READ ONLY; statement20s/lock3s/connection15s/process65s/job8min limits; ends ROLLBACK. A distinct transaction handles runtime role query, metadata inspection and (if exists) history read. Snapshots across these queries are not globally atomic; no app/history writes.
- No auth.users, application record data, row counts, emails, names, bodies or private settings selected. Column/index/constraint/policy catalog metadata processed in memory only; arbitrary DB strings/definitions/role/login/host/password never included in report. No direct URLs serialized. Migration names printed ONLY when in checked-in local history; unknown names/checksums only summarized as counts/mismatch flags.
- Result in workflow log and GitHub Step Summary: sanitized separate UAM/VVFT JSON, no artifact upload. Retain according to repository log/summary access/retention; share sanitized summary here, not secrets or raw psql errors.

## Output and honest limitations
- `RUNTIME_AND_DIRECT_SELECT_SUCCEEDED`: both actual database connections SELECT succeeded, not full application/RLS acceptance.
- `targetRefMatch:true`: configured URL refs matched independently supplied expected refs; it is not external proof that human input labeled correct intended production projects. Distinct refs required.
- Runtime checked booleans: readOnly, correct appRoleUsage, super/bypass, inherited table ownership, public-schema CREATE and schema public. A problematic connection gets REVIEW_REQUIRED; no roles/grants modified.
- Expected local13 UAM/38 VVFT model-table and scalar/enum COLUMN PRESENCE checked; missing expected identifiers printed only from local schema. No full Prisma engine/network/model query is executed. Nullability/default/type/enum values/column constraints are NOT certified by presence. Catalog constraint/index counts, invalid index count and missing-table/RLS flags help subsequent review but do not prove exact FK/check/index equivalence.
- Broad application/PUBLIC policy count based on literal true/parenthesized true—not a complete SQL theorem/proof of RLS isolation. Behavioral restricted-user/negative and positive application queries still needed separately. Complex permissive policy or unknown live functions/grants may require DBA review beyond this count.
- Migration states compared to local SQL SHA256: MATCH, PENDING, FAILED_OR_CHECKSUM_MISMATCH; unknown history count. No apply/resolve/reset/db push. Absent _prisma_migrations reported without creating it.
- `REFUSED` means setup/target/TLS incomplete before queries; `FAILED_OR_INCOMPLETE` means at least part of SQL/connectivity failed, never reported inspected. Raw driver error not exported; authorized operator checks network/auth/access securely. `REVIEW_REQUIRED` always: even job exit0 is only execution success, never permission to migrate or production-ready certificate. Source data still preserved.

Current checkout schema/migration paths are needed by script. This PR includes NO new migration. It compares against the two existing migrations per database in main; unrecognized history is flagged, never modified. The optional embedded helper discovers checked-in migrations and does not claim baseline policies are already remediated. Script derives expected structure/history from checkout being inspected, and report must be interpreted with that exact source revision.

## Minimal next action for owner
Create environment, four secrets and two nonsecret refs. Tell the assistant **setup saved**—do not send values. Workflow publication has NOT happened; arrange separately so current Vercel main automation is not accidentally triggered. After an approved manual run, copy sanitized Step Summary to continue policy/schema compatibility review. No additional database credentials need be passed through chat.
