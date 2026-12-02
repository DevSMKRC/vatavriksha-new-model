// Minimal flat ESLint config with TypeScript parser (PRD §25.4).
import tsParser from '@typescript-eslint/parser';

export default [
  { ignores: ['**/node_modules/**', '**/dist/**', '**/generated/**', '**/dist/**'] },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsParser,
      ecmaVersion: 2022,
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      'no-unused-vars': 'off', // handled by TypeScript
      'no-console': ['warn', { allow: ['warn', 'error'] }], // no secret logging; no noisy console
    },
  },
];
