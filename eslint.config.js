import path from 'node:path';
import { fileURLToPath } from 'node:url';
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import { globalIgnores } from 'eslint/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default tseslint.config([
	globalIgnores(['dist']),
	{
		files: ['**/*.{ts,tsx}'],
		extends: [
			js.configs.recommended,
			tseslint.configs.recommended,
			reactHooks.configs['recommended-latest'],
			reactRefresh.configs.vite,
		],
		languageOptions: {
			ecmaVersion: 2020,
			globals: globals.browser,
			parserOptions: {
				project: './tsconfig.eslint.json',
				tsconfigRootDir: __dirname,
			},
		},
		rules: {
			'@typescript-eslint/no-unused-vars': [
				'error',
				{
					argsIgnorePattern: '^_',
					varsIgnorePattern: '^_',
					caughtErrorsIgnorePattern: '^_',
				},
			],
			'@typescript-eslint/no-floating-promises': 'error',
			'@typescript-eslint/no-misused-promises': 'error',
		},
	},
	// #1562: one helper builds every Stellar Expert link. Hard-coded explorer
	// hosts ignore VITE_STELLAR_NETWORK and can point to the wrong network.
	{
		files: ['**/*.{ts,tsx}'],
		ignores: ['src/constants/stellar.ts'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{
					selector: 'Literal[value=/stellar\\.expert/]',
					message:
						'Use the Stellar Expert helpers in src/constants/stellar.ts instead of hard-coding explorer URLs.',
				},
				{
					selector: 'TemplateElement[value.raw=/stellar\\.expert/]',
					message:
						'Use the Stellar Expert helpers in src/constants/stellar.ts instead of hard-coding explorer URLs.',
				},
			],
		},
	},
	// Tests may assert the full expected URL. Production files must not.
	{
		files: ['**/*.{test,spec}.{ts,tsx}', '**/__tests__/**/*.{ts,tsx}'],
		rules: {
			'no-restricted-syntax': 'off',
		},
	},
]);
