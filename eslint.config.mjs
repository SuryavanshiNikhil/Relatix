import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

const browserGlobals = {
  window: 'readonly',
  document: 'readonly',
  console: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
}

const nodeGlobals = {
  process: 'readonly',
  console: 'readonly',
  __dirname: 'readonly',
  Buffer: 'readonly',
  URL: 'readonly',
  fetch: 'readonly',
  AbortSignal: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
}

export default tseslint.config(
  {
    ignores: [
      'node_modules/**',
      'out/**',
      'release/**',
      'backend/.venv/**',
      'backend/dist/**',
      'backend/build/**',
      'backend/dev-data/**',
      'src/shared/api/generated.ts',
      'playwright-report/**',
      'e2e-artifacts/**',
      'landing-page/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['src/renderer/**/*.{ts,tsx}', 'tests/renderer/**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': reactHooks,
    },
    languageOptions: {
      globals: browserGlobals,
    },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
    },
  },
  {
    files: [
      'src/main/**/*.ts',
      'src/preload/**/*.ts',
      'scripts/*.mjs',
      'tests/node/*.test.mjs',
      'electron.vite.config.ts',
      'vitest.config.mts',
      'playwright.config.ts',
      'tests/e2e/**/*.ts',
    ],
    languageOptions: {
      globals: nodeGlobals,
    },
  },
)
