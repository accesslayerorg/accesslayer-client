import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright smoke tests for core user journeys (#1529).
 *
 * Runs against the production build served by `pnpm preview`. Every API
 * request is answered from fixtures and every non-local request is blocked,
 * and the wallet is an injected mock, so no test touches a real network or
 * wallet. See docs/e2e-testing.md.
 */
const PORT = Number(process.env.E2E_PORT ?? 4173);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const isCI = Boolean(process.env.CI);

export default defineConfig({
	testDir: './e2e',
	outputDir: './test-results',
	fullyParallel: true,
	forbidOnly: isCI,
	retries: isCI ? 1 : 0,
	workers: isCI ? 2 : undefined,
	// Keep the whole suite well under the 10-minute CI budget.
	globalTimeout: 9 * 60 * 1000,
	timeout: 45 * 1000,
	expect: { timeout: 10 * 1000 },
	reporter: isCI
		? [['github'], ['html', { open: 'never' }]]
		: [['list'], ['html', { open: 'never' }]],
	use: {
		baseURL: BASE_URL,
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
		video: 'off',
		serviceWorkers: 'block',
	},
	projects: [
		{
			name: 'desktop-chromium',
			use: { ...devices['Desktop Chrome'] },
		},
		{
			name: 'mobile-chromium',
			use: { ...devices['Pixel 7'] },
		},
	],
	webServer: {
		command: `pnpm preview --host 127.0.0.1 --port ${PORT} --strictPort`,
		url: BASE_URL,
		reuseExistingServer: !isCI,
		timeout: 120 * 1000,
		stdout: 'ignore',
		stderr: 'pipe',
	},
});
