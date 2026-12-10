"""Offline guard/output tests only. No subprocess DB connection or real secrets."""
import json
import subprocess
import unittest
from unittest.mock import patch
from contextlib import redirect_stdout
import io
from types import SimpleNamespace
from readonly_inspection import targets, Refused, query, expected_models, safe_catalog, tls_diagnostics, main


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


if __name__ == '__main__':
    unittest.main()
