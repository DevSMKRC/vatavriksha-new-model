"""Offline guard/output tests only. No subprocess DB connection or real secrets."""
import json
import subprocess
import unittest
from types import SimpleNamespace
from readonly_inspection import targets, Refused, query, expected_models, safe_catalog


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


if __name__ == '__main__':
    unittest.main()
