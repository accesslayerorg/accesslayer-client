import path from 'path';
import react from '@vitejs/plugin-react-swc';
import { defineConfig, configDefaults } from 'vitest/config';

export default defineConfig({
	// Same build identity defines as vite.config.ts, with the local
	// development marker so tests never depend on a real checkout.
	define: {
		__APP_VERSION__: JSON.stringify('0.0.0'),
		__APP_COMMIT__: JSON.stringify('dev'),
	},
	plugins: [react()],
	test: {
		globals: true,
		environment: 'jsdom',
		setupFiles: ['./src/test/setup.ts'],
		// Suites exercise simulated flows end to end, so they run in demo mode
		// (#1559). Tests for the production default turn it off explicitly.
		env: { VITE_DEMO_MODE: 'true' },
		pool: 'threads',
		maxWorkers: 1,
		minWorkers: 1,
		fileParallelism: false,
		exclude: [
			...configDefaults.exclude,
			'**/.kilo/**',
			'**/.kiro/**',
			'**/.freebuff/**',
			'**/node_modules/**',
			'**/dist/**',
			// Playwright smoke tests run with `pnpm test:e2e` (#1529).
			'e2e/**',
		],
	},
	resolve: {
		alias: {
			'@': path.resolve(__dirname, './src'),
		},
	},
});
