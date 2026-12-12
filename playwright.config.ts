import { defineConfig } from '@playwright/test'

const cdpPort = Number.parseInt(process.env.RELATIX_E2E_CDP_PORT ?? '9333', 10)

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: 'e2e-artifacts/test-results',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  maxFailures: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'e2e-artifacts/playwright-report', open: 'never' }],
    ['json', { outputFile: 'e2e-artifacts/report.json' }],
  ],
  use: {
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off',
  },
  webServer: {
    command: 'npm run dev -- --e2e',
    url: `http://127.0.0.1:${cdpPort}/json/version`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
})
