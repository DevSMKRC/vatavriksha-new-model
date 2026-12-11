"""Fixed read-only PostgreSQL metadata inspection. Never import application code or write DB.
Only sanitized structural findings emitted. No subprocess stderr/raw stdout persisted or printed.
Environment secrets are child process env, never CLI args. stdlib + psql only; no npm install.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit, parse_qs

ROOT = Path(__file__).resolve().parents[1]
KEYS = ('UAM_DATABASE_URL', 'UAM_DIRECT_URL', 'VVFT_DATABASE_URL', 'VVFT_DIRECT_URL')


class Refused(Exception):
    def __init__(self, code, diagnostics=None):
        super().__init__(code)
        self.diagnostics = diagnostics


def tls_diagnostics(environment):
    """Fixed names and enumerated statuses ONLY; never export input or query values."""
    report = {}
    for key in KEYS:
        raw = environment.get(key, '')
        if not raw:
            status = 'MISSING_INPUT'
        elif raw != raw.strip() or raw[:1] in (chr(34), chr(39)) or raw[-1:] in (chr(34), chr(39)):
            status = 'SURROUNDING_WHITESPACE_OR_QUOTES'
        else:
            try:
                parsed = urlsplit(raw)
                modes = parse_qs(parsed.query, keep_blank_values=True).get('sslmode', [])
                if not modes:
                    status = 'MISSING_SSLMODE'
                elif len(modes) != 1:
                    status = 'DUPLICATE_SSLMODE'
                elif not modes[0]:
                    status = 'BLANK_SSLMODE'
                elif modes[0] not in ('require', 'verify-ca', 'verify-full'):
                    status = 'UNSUPPORTED_SSLMODE'
                else:
                    status = 'TLS_PARAMETER_OK'
            except ValueError:
                status = 'MALFORMED_URL'
        report[key] = status
    return report


def targets(environment):
    if environment.get('INSPECTION_APPROVED') != 'yes':
        raise Refused('READ_ONLY_APPROVAL_REQUIRED')
    refs = [environment.get(k + '_EXPECTED_PROJECT_REF', '') for k in ('UAM', 'VVFT')]
    if any(not re.fullmatch(r'[a-z0-9]{6,64}', ref) for ref in refs) or refs[0] == refs[1]:
        raise Refused('DISTINCT_VERIFIED_PROJECT_REFS_REQUIRED')
    diagnostics = tls_diagnostics(environment)
    if any(status != 'TLS_PARAMETER_OK' for status in diagnostics.values()):
        raise Refused('CONNECTION_INPUT_PREFLIGHT_FAILED', diagnostics)
    result = {}
    for key in KEYS:
        raw = environment.get(key, '')
        if not raw or '\n' in raw or '\r' in raw:
            raise Refused('MISSING_OR_INVALID_CONNECTION_INPUT')
        try:
            u = urlsplit(raw)
            port = u.port or 5432
        except ValueError:
            raise Refused('MALFORMED_CONNECTION_INPUT') from None
        ref = refs[0 if key.startswith('UAM_') else 1]
        host = (u.hostname or '').lower()
        username, password = unquote(u.username or ''), unquote(u.password or '')
        direct_host = host in ('db.' + ref + '.supabase.co', 'db.' + ref + '.supabase.in')
        pool_host = (host.endswith('.pooler.supabase.com') or host == 'pooler.supabase.com') and username.endswith('.' + ref)
        ssl = parse_qs(u.query).get('sslmode', [''])[0]
        dbname = unquote(u.path.lstrip('/'))
        if u.scheme not in ('postgres', 'postgresql') or not (direct_host or pool_host) or not username or not password or not dbname or u.fragment:
            raise Refused('CONNECTION_DOES_NOT_MATCH_VERIFIED_PROJECT')
        if ssl not in ('require', 'verify-ca', 'verify-full'):
            raise Refused('EXPLICIT_TLS_REQUIRED')
        if any(c in username + password + dbname for c in ('\x00', '\n', '\r')):
            raise Refused('INVALID_CONNECTION_COMPONENT')
        # Whitelist libpq inputs: no ambient service/PGOPTIONS/hostaddr override.
        child = {k: environment[k] for k in ('PATH', 'HOME', 'LANG', 'LC_ALL', 'SYSTEMROOT', 'SSL_CERT_FILE', 'SSL_CERT_DIR') if k in environment}
        child.update(PGHOST=host, PGPORT=str(port), PGUSER=username, PGPASSWORD=password,
                     PGDATABASE=dbname, PGSSLMODE=ssl, PGCONNECT_TIMEOUT='15',
                     PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=20000 -c lock_timeout=3000 -c idle_in_transaction_session_timeout=30000')
        result[key] = child
    return result



def connection_failure_category(stderr):
    """Examine captured stderr in memory; emit ONLY fixed categories, never a substring."""
    message = (stderr or '').lower()
    checks = (
        ('PASSWORD_AUTHENTICATION_FAILED', ('password authentication failed', 'wrong password')),
        ('POOLER_TENANT_OR_USER_NOT_FOUND', ('tenant or user not found',)),
        ('DATABASE_LOGIN_NOT_PERMITTED', ('not permitted to log in', 'cannot login', 'cannot log in')),
        ('DATABASE_ROLE_NOT_FOUND', ('role ', 'does not exist')),
        ('READ_PERMISSION_DENIED', ('permission denied',)),
        ('DNS_RESOLUTION_FAILED', ('could not translate host name', 'name or service not known', 'temporary failure in name resolution')),
        ('NETWORK_UNREACHABLE', ('network is unreachable', 'no route to host')),
        ('CONNECTION_REFUSED', ('connection refused',)),
        ('CONNECTION_TIMEOUT', ('connection timed out', 'timeout expired')),
        ('TLS_CERTIFICATE_VERIFICATION_FAILED', ('certificate verify failed', 'certificate verification failed', 'root certificate file')),
        ('TLS_CONNECTION_FAILED', ('ssl error', 'tls error', 'server does not support ssl')),
        ('CONNECTION_LIMIT_REACHED', ('too many connections', 'maxclients', 'remaining connection slots')),
        ('READ_ONLY_QUERY_TIMEOUT', ('statement timeout', 'lock timeout')),
        ('READ_ONLY_SQL_REJECTED', ('read-only transaction',)),
        ('DATABASE_PARAMETER_REJECTED', ('unsupported startup parameter', 'unrecognized configuration parameter')),
    )
    for category, markers in checks:
        # A role-not-found match needs BOTH phrases; other categories match any fixed marker.
        if (all(marker in message for marker in markers) if category == 'DATABASE_ROLE_NOT_FOUND' else any(marker in message for marker in markers)):
            return category
    return 'CONNECTION_OR_READ_ONLY_QUERY_FAILED'


def query(env, sql, runner=subprocess.run):
    # SQL supplied only by the fixed program below; no user-provided SQL/identifiers interpolated.
    wrapper = "BEGIN READ ONLY;\nSET LOCAL statement_timeout='20s';\nSET LOCAL lock_timeout='3s';\n" + sql + '\nROLLBACK;\n'
    try:
        p = runner(['psql', '-X', '-w', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1'], input=wrapper,
                   env=env, capture_output=True, text=True, timeout=65)
    except (OSError, subprocess.TimeoutExpired):
        raise Refused('CLIENT_UNAVAILABLE_OR_QUERY_TIMEOUT') from None
    if p.returncode != 0:
        raise Refused(connection_failure_category(p.stderr))
    try:
        return json.loads(p.stdout.strip())
    except (ValueError, TypeError):
        raise Refused('UNEXPECTED_METADATA_RESULT') from None


RUNTIME_SQL = """
SELECT json_build_object(
 'readOnly',current_setting('transaction_read_only')='on',
 'currentSchemaPublic',current_schema()='public',
 'runtimeUsesExpectedAppRole',current_user='__EXPECTED_APP_ROLE__',
 'roleSuperuser',(SELECT rolsuper FROM pg_roles WHERE rolname=current_user),
 'roleBypassRls',(SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user),
 'ownsPublicTables',EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND pg_has_role(current_user,c.relowner,'MEMBER')),
 'appRoleUsage',EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname='__EXPECTED_APP_ROLE__' AND pg_has_role(current_user,r.oid,'USAGE')),
 'publicSchemaCreate',has_schema_privilege(current_user,'public','CREATE')
);
"""
APP_ROLE_SQL = """
SELECT json_build_object(
 'readOnly',current_setting('transaction_read_only')='on',
 'exists',r.oid IS NOT NULL,
 'loginEnabled',r.rolcanlogin,
 'superuser',r.rolsuper,
 'bypassRls',r.rolbypassrls,
 'createRole',r.rolcreaterole,
 'createDatabase',r.rolcreatedb,
 'replication',r.rolreplication,
 'hasInheritedRoleMemberships',EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid),
 'ownsOrInheritsPublicTableOwner',EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND pg_has_role(r.oid,c.relowner,'MEMBER')),
 'publicSchemaCreate',CASE WHEN r.oid IS NULL THEN NULL ELSE has_schema_privilege(r.oid,'public','CREATE') END,
 'publicSchemaUsage',CASE WHEN r.oid IS NULL THEN NULL ELSE has_schema_privilege(r.oid,'public','USAGE') END,
 'ownsOrInheritsPrivateHelperSchema',EXISTS(SELECT 1 FROM pg_namespace n WHERE n.nspname='app_private' AND pg_has_role(r.oid,n.nspowner,'MEMBER')),
 'publicTableSelectCount',(SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND CASE WHEN r.oid IS NULL THEN false ELSE has_table_privilege(r.oid,c.oid,'SELECT') END),
 'rolesThatInheritThisAppRoleCount',(SELECT count(*) FROM pg_auth_members m WHERE m.roleid=r.oid),
 'inspectionConnectionIsThisAppRole',current_user='__EXPECTED_APP_ROLE__'
) FROM (SELECT 1) seed LEFT JOIN pg_roles r ON r.rolname='__EXPECTED_APP_ROLE__';
"""


def app_role_disposition(role):
    """Catalog attributes only; no password, login attempt or behavioral-policy assertion."""
    if not role.get('readOnly'):
        return 'INSPECTION_INCOMPLETE'
    if not role.get('exists'):
        return 'APP_ROLE_MISSING'
    risk = ('superuser', 'bypassRls', 'createRole', 'createDatabase', 'replication',
            'hasInheritedRoleMemberships', 'ownsOrInheritsPublicTableOwner',
            'publicSchemaCreate', 'ownsOrInheritsPrivateHelperSchema')
    if any(role.get(key) for key in risk):
        return 'UNSAFE_OR_UNREVIEWED_ROLE_ATTRIBUTES'
    if not role.get('publicSchemaUsage'):
        return 'SCHEMA_USAGE_REVIEW_REQUIRED'
    return 'EXISTING_LOGIN_CANDIDATE_NOT_AUTHENTICATED' if role.get('loginEnabled') else 'NOLOGIN_ROLE_REQUIRES_APPROVED_LOGIN_CONFIGURATION'


CATALOG_SQL = """
SELECT json_build_object(
 'readOnly',current_setting('transaction_read_only')='on',
 'tables',coalesce((SELECT json_agg(json_build_object('table',c.relname,'rls',c.relrowsecurity,'forced',c.relforcerowsecurity)) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p')), '[]'::json),
 'columns',coalesce((SELECT json_agg(json_build_object('table',table_name,'column',column_name,'type',udt_name,'nullable',is_nullable)) FROM information_schema.columns WHERE table_schema='public'), '[]'::json),
 'constraints',coalesce((SELECT json_agg(json_build_object('table',c.relname,'type',co.contype)) FROM pg_constraint co JOIN pg_class c ON c.oid=co.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'), '[]'::json),
 'indexes',coalesce((SELECT json_agg(json_build_object('table',t.relname,'unique',i.indisunique,'valid',i.indisvalid)) FROM pg_index i JOIN pg_class t ON t.oid=i.indrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public'), '[]'::json),
 'policies',coalesce((SELECT json_agg(json_build_object('table',tablename,'broad',regexp_replace(coalesce(qual,''),'[()[:space:]]','','g')='true' OR regexp_replace(coalesce(with_check,''),'[()[:space:]]','','g')='true','app',roles && ARRAY['uam_app','vvft_app','public']::name[])) FROM pg_policies WHERE schemaname='public'), '[]'::json),
 'historyPresent',to_regclass('public._prisma_migrations') IS NOT NULL
);
"""
HISTORY_SQL = """
SELECT coalesce(json_agg(json_build_object('name',migration_name,'checksum',checksum,'finished',finished_at IS NOT NULL,'rolledBack',rolled_back_at IS NOT NULL)), '[]'::json)
FROM public._prisma_migrations;
"""


def expected_models(kind):
    schema = (ROOT / 'prisma' / kind / 'schema.prisma').read_text(encoding='utf-8-sig')
    models = dict(re.findall(r'model\s+(\w+)\s*\{(.*?)^\}', schema, flags=re.S | re.M))
    enums = set(re.findall(r'enum\s+(\w+)\s*\{', schema))
    scalars = {'String', 'BigInt', 'Int', 'DateTime', 'Boolean', 'Float', 'Decimal', 'Json', 'Bytes'}
    result = {}
    for model, body in models.items():
        table_match = re.search(r'@@map\("([^\"]+)"\)', body)
        table = table_match[1] if table_match else model
        columns = set()
        for line in body.splitlines():
            m = re.match(r'\s*(\w+)\s+([\w]+)[?\[\]]*\s*(.*)', line)
            if m and m[2] in scalars | enums:
                mapped = re.search(r'(?<!@)@map\("([^\"]+)"\)', m[3])
                columns.add(mapped[1] if mapped else m[1])
        result[table] = sorted(columns)
    if not result:
        raise Refused('NO_LOCAL_PRISMA_MODELS')
    return result


def safe_catalog(kind, catalog, history, models):
    # Output identifiers ONLY from checked-in schemas/migration paths, not arbitrary DB strings.
    tables = {t['table']: t for t in catalog['tables'] if t.get('table') in models}
    columns = {}
    for c in catalog['columns']:
        if c.get('table') in models:
            columns.setdefault(c['table'], set()).add(c['column'])
    missing_tables = sorted(set(models) - set(tables))
    missing_columns = {t: sorted(set(cols) - columns.get(t, set())) for t, cols in models.items() if t in tables and set(cols) - columns.get(t, set())}
    broad = sum(bool(p.get('broad') and p.get('app')) for p in catalog['policies'] if p.get('table') in models)
    local = {p.parent.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT / 'prisma' / kind / 'migrations').glob('*/migration.sql')}
    present = {name: [x for x in history if x.get('name') == name] for name in local}
    history_report = {}
    for name, checksum in local.items():
        entries = present[name]
        active = [x for x in entries if not x.get('rolledBack')]
        history_report[name] = 'PENDING' if not active else 'MATCH' if len(active) == 1 and active[0].get('finished') and active[0].get('checksum') == checksum else 'FAILED_OR_CHECKSUM_MISMATCH'
    return {
        'readOnly': catalog.get('readOnly') is True,
        'expectedTables': len(models), 'foundExpectedTables': len(tables),
        'missingExpectedTables': missing_tables, 'missingExpectedColumns': missing_columns,
        'expectedTablesWithoutRls': sorted(t for t, row in tables.items() if not row.get('rls')),
        'broadApplicationPolicies': broad,
        'constraintCounts': {k: sum(1 for x in catalog['constraints'] if x.get('table') in models and x.get('type') == k) for k in ('p', 'f', 'u', 'c')},
        'invalidIndexes': sum(not x.get('valid') for x in catalog['indexes'] if x.get('table') in models),
        'indexCount': sum(x.get('table') in models for x in catalog['indexes']),
        'migrationHistoryPresent': bool(catalog.get('historyPresent')),
        'localMigrationStatus': history_report,
        'unrecognizedMigrationEntries': sum(x.get('name') not in local for x in history),
        'prismaResult': 'MISSING_EXPECTED_STRUCTURE' if missing_tables or missing_columns else 'EXPECTED_TABLE_COLUMN_PRESENCE_ONLY',
        'limits': 'No row contents/counts/auth.users. Presence is NOT full type/default/nullability/enum/constraint/index equivalence or behavioral RLS/Prisma/provider verification.'
    }


def main():
    report = {'inspection': 'READ_ONLY_METADATA', 'databases': {}}
    try:
        config = targets(os.environ)
    except Refused as e:
        result = {'status': 'REFUSED', 'code': str(e)}
        if e.diagnostics is not None:
            result['variables'] = e.diagnostics
            result['nextAction'] = 'Update only flagged GitHub database-inspection environment secrets; retain full URL and one explicit supported TLS parameter. Never share values.'
        output = json.dumps(result, indent=2)
        print(output)
        summary = os.environ.get('GITHUB_STEP_SUMMARY')
        if summary:
            with open(summary, 'a', encoding='utf8') as f:
                f.write('## Read-only inspection preflight (no database queried)\n```json\n' + output + '\n```\n')
        return 2
    for kind in ('uam', 'vvft'):
        item = {'targetRefMatch': True, 'independentProjectRefsConfirmedByConfiguration': True}
        report['databases'][kind.upper()] = item
        stage = 'RUNTIME_ROLE_CHECK'
        try:
            item['runtime'] = query(config[kind.upper() + '_DATABASE_URL'], RUNTIME_SQL.replace('__EXPECTED_APP_ROLE__', kind + '_app'))
            stage = 'EXISTING_APP_ROLE_CATALOG'
            item['appRole'] = query(config[kind.upper() + '_DIRECT_URL'], APP_ROLE_SQL.replace('__EXPECTED_APP_ROLE__', kind + '_app'))
            item['appRoleDisposition'] = app_role_disposition(item['appRole'])
            stage = 'SCHEMA_CATALOG'
            catalog = query(config[kind.upper() + '_DIRECT_URL'], CATALOG_SQL)
            stage = 'MIGRATION_HISTORY'
            history = query(config[kind.upper() + '_DIRECT_URL'], HISTORY_SQL) if catalog.get('historyPresent') else []
            item['catalog'] = safe_catalog(kind, catalog, history, expected_models(kind))
            item['connectivity'] = 'RUNTIME_AND_DIRECT_SELECT_SUCCEEDED'
            rt = item['runtime']
            item['runtimeLeastPrivilege'] = 'REVIEW_REQUIRED' if any(rt.get(k) for k in ('roleSuperuser', 'roleBypassRls', 'ownsPublicTables', 'publicSchemaCreate')) or not rt.get('appRoleUsage') or not rt.get('readOnly') else 'CHECKED_ATTRIBUTES_ONLY'
            item['databaseIdentity'] = 'URL_REF_VALIDATED; database/schema names not exported; actual runtime search_path public=' + str(rt.get('currentSchemaPublic') is True)
        except Refused as e:
            item['connectivity'] = 'FAILED_OR_INCOMPLETE'
            item['code'] = str(e)
            item['failedStep'] = stage
        except Exception:
            # Never emit raw driver errors, database strings, source values or tracebacks.
            item['connectivity'] = 'FAILED_OR_INCOMPLETE'
            item['code'] = 'UNEXPECTED_INSPECTION_ERROR'
            item['failedStep'] = stage
    report['status'] = 'REVIEW_REQUIRED'
    report['liveVerification'] = 'Metadata inspection only, not approval to migrate/deploy or proof of application/RLS behavior'
    output = json.dumps(report, indent=2)
    print(output)
    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    if summary:
        with open(summary, 'a', encoding='utf8') as f:
            f.write('## Sanitized database inspection\n```json\n' + output + '\n```\n')
    return 1 if any(v.get('connectivity') != 'RUNTIME_AND_DIRECT_SELECT_SUCCEEDED' for v in report['databases'].values()) else 0


if __name__ == '__main__':
    sys.exit(main())
