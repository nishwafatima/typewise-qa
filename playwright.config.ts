import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Playwright configuration for the Typewise AI workflow suite.
 *
 * Key choices:
 * - storageState: we authenticate once (magic link) in global-setup and reuse
 *   the session, so specs start logged in.
 * - fullyParallel: specs run concurrently for speed AND so we can run the same
 *   stochastic prompt many times in parallel for the consistency checks.
 * - retries: guardrail (deterministic) tests shouldn't need retries; we keep a
 *   small retry only on CI to absorb network flakiness, NOT AI variance.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : undefined,
  timeout: 60_000,
  expect: { timeout: 15_000 },

  reporter: [
    ['html', { open: 'never' }],
    ['list'],
    // Custom summary for the semantic/judge results lives in utils/eval-reporter.
    ['json', { outputFile: 'results/results.json' }],
  ],

  use: {
    baseURL: process.env.BASE_URL ?? 'https://platform.staging.typewise.app',
    storageState: 'playwright/.auth/user.json',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  // Auth runs first as a dependency, producing the storageState file.
  projects: [
    { name: 'setup', testMatch: /global-setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
    },
  ],
});
