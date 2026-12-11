"""Offline guard/output tests only. No subprocess DB connection or real secrets."""
import json
import subprocess
import unittest
from unittest.mock import patch
from contextlib import redirect_stdout
import io
from types import SimpleNamespace
from readonly_inspection import targets, Refused, query, expected_models, safe_catalog, tls_diagnostics, main, app_role_disposition, APP_ROLE_SQL, connection_failure_category


def environment():
    e = {'INSPECTION_APPROVED': 'yes', 'UAM_EXPECTED_PROJECT_REF': 'testuama', 'VVFT_EXPECTED_PROJECT_REF': 'testvvftb', 'PATH': '/usr/bin', 'PGHOSTADDR': 'evil.invalid', 'PGSERVICE': 'unexpected'}
    for k in ('UAM_DATABASE_URL', 'UAM_DIRECT_URL'):
        e[k] = 'postgresql://uam_app:SYNTHETIC_ONLY@db.testuama.supabase.co/postgres?sslmode=require'
    for k in ('VVFT_DATABASE_URL', 'VVFT_DIRECT_URL'):
        e[k] = 'postgresql://vvft_app:SYNTHETIC_ONLY@db.testvvftb.supabase.co/postgres?sslmode=require'
    return e


class GuardTests(unittest.TestCase):
    def test_distinct_matching_target_urls_and_readonly_child_env(self):
        result = targets(environment())
        self.assertEqual(len(result), 4)
        for child in result.values():
            self.assertNotIn('PGSERVICE', child)
            self.assertNotIn('PGHOSTADDR', child)
            self.assertNotIn('UAM_DATABASE_URL', child)
            self.assertIn('default_transaction_read_only=on', child['PGOPTIONS'])

    def test_refusal_cases_never_need_sql(self):
        for change in ({'INSPECTION_APPROVED': 'no'}, {'UAM_DATABASE_URL': ''}, {'UAM_EXPECTED_PROJECT_REF': 'testvvftb'}, {'VVFT_EXPECTED_PROJECT_REF': 'testuama'}, {'UAM_DIRECT_URL': 'postgresql://u:p@unknown.invalid/db?sslmode=require'}, {'UAM_DIRECT_URL': 'postgresql://u:p@db.testuama.supabase.co/db'}, {'UAM_DIRECT_URL': 'postgresql://u:p@db.testuama.supabase.co/db?sslmode=disable'}, {'UAM_DIRECT_URL': 'postgresql://u:p@db.testuama.supabase.co:bad/db?sslmode=require'}):
            with self.subTest(change=list(change)):
                with self.assertRaises(Refused):
                    targets({**environment(), **change})

    def test_pooler_expected_ref(self):
        e = environment()
        e['UAM_DATABASE_URL'] = 'postgresql://uam_app.testuama:SYNTHETIC_ONLY@aws-0.region.pooler.supabase.com:6543/postgres?sslmode=require'
        self.assertIn('UAM_DATABASE_URL', targets(e))
        e['UAM_DATABASE_URL'] = e['UAM_DATABASE_URL'].replace('testuama', 'wrongref')
        with self.assertRaises(Refused):
            targets(e)

    def test_query_fixed_transaction_and_no_cli_credentials(self):
        calls = []
        def runner(args, **kw):
            calls.append((args, kw))
            return SimpleNamespace(returncode=0, stdout='{"readOnly":true}', stderr='')
        child = targets(environment())['UAM_DATABASE_URL']
        self.assertTrue(query(child, 'SELECT 1;', runner)['readOnly'])
        args, kw = calls[0]
        self.assertNotIn('SYNTHETIC_ONLY', json.dumps(args))
        self.assertTrue(kw['input'].startswith('BEGIN READ ONLY;'))
        self.assertTrue(kw['input'].endswith('ROLLBACK;\n'))
        self.assertLessEqual(kw['timeout'], 65)
        self.assertTrue(kw['capture_output'])

    def test_driver_errors_and_raw_output_never_propagate(self):
        def failed(*_args, **_kw):
            return SimpleNamespace(returncode=1, stdout='CREDENTIAL_CANARY', stderr='postgresql://PASSWORD_CANARY')
        with self.assertRaises(Refused) as error:
            query({}, 'SELECT 1;', failed)
        self.assertNotIn('CANARY', str(error.exception))
        def timeout(*_args, **_kw):
            raise subprocess.TimeoutExpired('SECRET_CANARY', 1)
        with self.assertRaises(Refused) as error:
            query({}, 'SELECT 1;', timeout)
        self.assertNotIn('CANARY', str(error.exception))

    def test_schema_parser_excludes_relations_retains_scalar_and_enum(self):
        uam = expected_models('uam')
        vvft = expected_models('vvft')
        self.assertEqual(len(uam), 13)
        self.assertEqual(len(vvft), 38)
        self.assertIn('user_uuid', uam['user_profiles'])
        self.assertIn('account_status', uam['user_profiles'])
        self.assertNotIn('roles', uam['user_profiles'])
        self.assertIn('from_person_id', vvft['relationship_registry'])

    def test_catalog_output_whitelists_local_identifiers_not_database_content(self):
        models = {'user_profiles': ['user_uuid', 'account_status']}
        catalog = {'readOnly': True, 'tables': [{'table': 'user_profiles', 'rls': True}, {'table': 'SECRET_TABLE_CANARY', 'rls': False}], 'columns': [{'table': 'user_profiles', 'column': 'user_uuid'}, {'table': 'user_profiles', 'column': 'SECRET_COLUMN_CANARY'}], 'constraints': [], 'indexes': [], 'policies': [{'table': 'user_profiles', 'app': True, 'broad': True}], 'historyPresent': True}
        result = safe_catalog('uam', catalog, [{'name': 'SECRET_MIGRATION_CANARY', 'checksum': 'PASSWORD_CANARY'}], models)
        text = json.dumps(result)
        self.assertNotIn('CANARY', text)
        self.assertEqual(result['missingExpectedColumns'], {'user_profiles': ['account_status']})
        self.assertEqual(result['broadApplicationPolicies'], 1)
        self.assertEqual(result['unrecognizedMigrationEntries'], 1)
        self.assertTrue(all(x == 'PENDING' for x in result['localMigrationStatus'].values()))


class TlsDiagnosticsTests(unittest.TestCase):
    def test_all_variables_reported_without_input_values(self):
        e = environment()
        e['UAM_DIRECT_URL'] = e['UAM_DIRECT_URL'].replace('?sslmode=require', '')
        report = tls_diagnostics(e)
        self.assertEqual(report['UAM_DIRECT_URL'], 'MISSING_SSLMODE')
        self.assertEqual(report['UAM_DATABASE_URL'], 'TLS_PARAMETER_OK')
        self.assertEqual(len(report), 4)
        self.assertNotIn('SYNTHETIC_ONLY', json.dumps(report))
        self.assertNotIn('postgresql://', json.dumps(report))

    def test_distinguishes_mistakes_without_echoing_mode_or_other_parameters(self):
        base = environment()['UAM_DIRECT_URL'].split('?')[0]
        for suffix, status in [('', 'MISSING_SSLMODE'), ('?sslmode=', 'BLANK_SSLMODE'), ('?sslmode=require&sslmode=require', 'DUPLICATE_SSLMODE'), ('?sslmode=disable', 'UNSUPPORTED_SSLMODE'), ('?sslmode=PRIVATE_CANARY', 'UNSUPPORTED_SSLMODE'), ('?sslmode=require', 'TLS_PARAMETER_OK'), ('?sslmode=verify-full', 'TLS_PARAMETER_OK'), ('?sslmode=verify-ca', 'TLS_PARAMETER_OK')]:
            with self.subTest(expected=status):
                e = environment()
                e['UAM_DIRECT_URL'] = base + suffix
                result = tls_diagnostics(e)
                self.assertEqual(result['UAM_DIRECT_URL'], status)
                self.assertNotIn('CANARY', json.dumps(result))

    def test_blank_duplicate_and_quoted_inputs_refused_before_sql(self):
        for raw in ['', ' ' + environment()['UAM_DIRECT_URL'], chr(34) + environment()['UAM_DIRECT_URL'] + chr(34), environment()['UAM_DIRECT_URL'] + '&sslmode=require']:
            e = environment()
            e['UAM_DIRECT_URL'] = raw
            with self.assertRaises(Refused) as error:
                targets(e)
            self.assertNotIn('SYNTHETIC_ONLY', str(error.exception))
            self.assertIsNotNone(error.exception.diagnostics)

    def test_main_reports_only_safe_names_statuses_and_never_queries_on_preflight_failure(self):
        e = environment()
        e['VVFT_DIRECT_URL'] = e['VVFT_DIRECT_URL'].replace('sslmode=require', 'sslmode=PRIVATE_CANARY')
        out = io.StringIO()
        with patch.dict('os.environ', e, clear=True), patch('readonly_inspection.query') as sql, redirect_stdout(out):
            self.assertEqual(main(), 2)
            sql.assert_not_called()
        text = out.getvalue()
        result = json.loads(text)
        self.assertEqual(result['variables']['VVFT_DIRECT_URL'], 'UNSUPPORTED_SSLMODE')
        self.assertNotIn('CANARY', text)
        self.assertNotIn('SYNTHETIC_ONLY', text)
        self.assertNotIn('postgresql://', text)


class ExistingRoleTests(unittest.TestCase):
    def safe_role(self):
        return {'readOnly': True, 'exists': True, 'loginEnabled': True, 'publicSchemaUsage': True}

    def test_missing_role_not_inferred_from_runtime_connection(self):
        self.assertEqual(app_role_disposition({'readOnly': True, 'exists': False}), 'APP_ROLE_MISSING')

    def test_safe_login_is_candidate_not_authenticated_or_policy_approved(self):
        self.assertEqual(app_role_disposition(self.safe_role()), 'EXISTING_LOGIN_CANDIDATE_NOT_AUTHENTICATED')

    def test_nologin_is_not_permission_to_modify_role(self):
        self.assertEqual(app_role_disposition({**self.safe_role(), 'loginEnabled': False}), 'NOLOGIN_ROLE_REQUIRES_APPROVED_LOGIN_CONFIGURATION')

    def test_each_unsafe_attribute_blocks_candidate(self):
        for key in ('superuser', 'bypassRls', 'createRole', 'createDatabase', 'replication', 'hasInheritedRoleMemberships', 'ownsOrInheritsPublicTableOwner', 'publicSchemaCreate', 'ownsOrInheritsPrivateHelperSchema'):
            with self.subTest(key=key):
                self.assertEqual(app_role_disposition({**self.safe_role(), key: True}), 'UNSAFE_OR_UNREVIEWED_ROLE_ATTRIBUTES')

    def test_membership_incoming_count_does_not_invert_inheritance(self):
        role = {**self.safe_role(), 'rolesThatInheritThisAppRoleCount': 1, 'hasInheritedRoleMemberships': False}
        self.assertEqual(app_role_disposition(role), 'EXISTING_LOGIN_CANDIDATE_NOT_AUTHENTICATED')

    def test_missing_schema_usage_and_incomplete_inspection(self):
        self.assertEqual(app_role_disposition({**self.safe_role(), 'publicSchemaUsage': False}), 'SCHEMA_USAGE_REVIEW_REQUIRED')
        self.assertEqual(app_role_disposition({'readOnly': False}), 'INSPECTION_INCOMPLETE')

    def test_catalog_query_does_not_read_role_passwords_or_modify_roles(self):
        sql = APP_ROLE_SQL.lower()
        for disallowed in ('pg_authid', 'rolpassword', 'alter role', 'create role', 'grant ', 'set role'):
            self.assertNotIn(disallowed, sql)
        self.assertIn('m.member=r.oid', sql)
        self.assertIn('m.roleid=r.oid', sql)


class ConnectionCategoryTests(unittest.TestCase):
    def test_known_failures_are_fixed_codes_only(self):
        cases = [
            ('FATAL: password authentication failed for user "USER_CANARY"', 'PASSWORD_AUTHENTICATION_FAILED'),
            ('FATAL: Tenant or user not found SECRET_CANARY', 'POOLER_TENANT_OR_USER_NOT_FOUND'),
            ('role "USER_CANARY" is not permitted to log in', 'DATABASE_LOGIN_NOT_PERMITTED'),
            ('role "USER_CANARY" does not exist', 'DATABASE_ROLE_NOT_FOUND'),
            ('permission denied for table SECRET_CANARY', 'READ_PERMISSION_DENIED'),
            ('could not translate host name "HOST_CANARY"', 'DNS_RESOLUTION_FAILED'),
            ('HOST_CANARY: Network is unreachable', 'NETWORK_UNREACHABLE'),
            ('HOST_CANARY: Connection refused', 'CONNECTION_REFUSED'),
            ('HOST_CANARY: timeout expired', 'CONNECTION_TIMEOUT'),
            ('SSL error: certificate verify failed PRIVATE_CANARY', 'TLS_CERTIFICATE_VERIFICATION_FAILED'),
            ('SSL error: PRIVATE_CANARY', 'TLS_CONNECTION_FAILED'),
            ('too many connections PRIVATE_CANARY', 'CONNECTION_LIMIT_REACHED'),
            ('canceling statement due to statement timeout', 'READ_ONLY_QUERY_TIMEOUT'),
            ('cannot INSERT in a read-only transaction', 'READ_ONLY_SQL_REJECTED'),
            ('unsupported startup parameter PRIVATE_CANARY', 'DATABASE_PARAMETER_REJECTED'),
            ('UNKNOWN_PRIVATE_CANARY', 'CONNECTION_OR_READ_ONLY_QUERY_FAILED'),
        ]
        for raw, expected in cases:
            with self.subTest(expected=expected):
                result = connection_failure_category(raw)
                self.assertEqual(result, expected)
                self.assertNotIn('CANARY', result)

    def test_query_never_returns_authentication_error_text(self):
        def runner(*args, **kwargs):
            return SimpleNamespace(returncode=2, stdout='', stderr='password authentication failed for user "USER_CANARY" password=PASSWORD_CANARY')
        with self.assertRaises(Refused) as error:
            query({}, 'SELECT 1;', runner)
        self.assertEqual(str(error.exception), 'PASSWORD_AUTHENTICATION_FAILED')

    def test_main_reports_failed_stage_but_no_raw_connection_details(self):
        output = io.StringIO()
        with patch.dict('os.environ', environment(), clear=True), patch('readonly_inspection.query', side_effect=Refused('PASSWORD_AUTHENTICATION_FAILED')), redirect_stdout(output):
            self.assertEqual(main(), 1)
        report = json.loads(output.getvalue())
        for database in report['databases'].values():
            self.assertEqual(database['failedStep'], 'RUNTIME_ROLE_CHECK')
            self.assertEqual(database['code'], 'PASSWORD_AUTHENTICATION_FAILED')
        self.assertNotIn('SYNTHETIC_ONLY', output.getvalue())
        self.assertNotIn('postgresql://', output.getvalue())


class LaterStageTests(unittest.TestCase):
    def test_direct_role_inspection_failure_distinguished_from_runtime_login(self):
        output = io.StringIO()
        results = [{'readOnly': True}, Refused('READ_PERMISSION_DENIED'), {'readOnly': True}, Refused('READ_PERMISSION_DENIED')]
        with patch.dict('os.environ', environment(), clear=True), patch('readonly_inspection.query', side_effect=results), redirect_stdout(output):
            self.assertEqual(main(), 1)
        for result in json.loads(output.getvalue())['databases'].values():
            self.assertEqual(result['failedStep'], 'EXISTING_APP_ROLE_CATALOG')
            self.assertEqual(result['runtime'], {'readOnly': True})

    def test_unknown_errors_do_not_export_any_driver_text(self):
        def runner(*args, **kwargs):
            return SimpleNamespace(returncode=1, stdout='PRIVATE_STDOUT_CANARY', stderr='PRIVATE_STDERR_CANARY postgresql://private')
        with self.assertRaises(Refused) as error:
            query({}, 'SELECT 1;', runner)
        self.assertEqual(str(error.exception), 'CONNECTION_OR_READ_ONLY_QUERY_FAILED')


if __name__ == '__main__':
    unittest.main()
