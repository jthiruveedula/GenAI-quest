import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

// Architecture §6.1: src/storage/progress.ts is the ONLY code allowed to touch
// localStorage. Architecture §9.3: @huggingface/transformers may be imported
// only by src/models/embedding.worker.ts (worker-only dynamic import).
export default tseslint.config(
  // 'video' is the Remotion project (its own toolchain + dependency
  // tree); the app lint gate does not reach into it.
  { ignores: ['dist', 'node_modules', 'public', 'dev-dist', 'video', '.claude'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // eslint-plugin-react-hooks v7 adds React Compiler rules to
      // `recommended`. They flag six deliberate, reviewed patterns in
      // shipped code (the ref-based emit gate in useLabEmit, effect-synced
      // SW prompt state, the SVG builder accumulators). Adopting those
      // rules means refactoring those components — a dedicated wave, not
      // a dependency bump. Enforcement stays at the v5 recommended level
      // until that wave lands.
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/refs': 'off',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Convention: a leading underscore marks an intentionally-unused
      // binding (e.g. destructured-to-omit fields in graders/tests).
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },
  {
    // Storage + model-import restrictions for all app source…
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'localStorage',
          message:
            'Only src/storage/progress.ts may touch localStorage (architecture §6.1). Use the storage module API.',
        },
        {
          name: 'sessionStorage',
          message:
            'sessionStorage is banned too — progress lives behind src/storage/progress.ts (architecture §6.1), and BYO keys are memory-only (§10).',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@huggingface/transformers',
              message:
                'Transformers.js may be imported only by src/models/embedding.worker.ts (architecture §9.3).',
            },
          ],
        },
      ],
    },
  },
  {
    // …with the two sanctioned exceptions.
    files: ['src/storage/**/*.{ts,tsx}'],
    rules: { 'no-restricted-globals': 'off' },
  },
  {
    files: ['src/models/embedding.worker.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
);
