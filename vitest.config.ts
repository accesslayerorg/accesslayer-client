import path from 'path';
import react from '@vitejs/plugin-react-swc';
import { defineConfig, configDefaults } from 'vitest/config';

export default defineConfig({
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
		],
	},
	resolve: {
		alias: {
			'@': path.resolve(__dirname, './src'),
		},
	},
});
