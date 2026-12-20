import path from 'node:path';
import { fileURLToPath } from 'node:url';
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import { globalIgnores } from 'eslint/config';

const featureDirectories = ['auction', 'bundle', 'airdrop', 'admin'];

const featureImportRestriction = feature => {
	const otherFeatures = featureDirectories.filter(name => name !== feature);
	const featurePattern = otherFeatures.join('|');

	return {
		files: [`src/components/${feature}/**/*.{ts,tsx}`],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							regex: `^(?:@/components/|(?:\\.{2}/)+)(?:${featurePattern})/`,
							message: `Feature components must not import from another feature folder. Use common or ui primitives instead.`,
						},
					],
				},
			],
		},
	};
};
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
	...featureDirectories.map(featureImportRestriction),
	{
		files: ['src/**/*.{ts,tsx}'],
		ignores: ['src/services/socketClient.ts'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{
					selector:
						"NewExpression:matches([callee.name='WebSocket'], [callee.property.name='WebSocket'])",
					message:
						'Subscribe through socketClient (src/services/socketClient.ts) instead of opening a WebSocket.',
				},
				{
					selector:
						"Property[key.name='mutationFn'] CallExpression:matches([callee.name='setTimeout'], [callee.object.name='window'][callee.property.name='setTimeout'])",
					message:
						'Mutation functions must submit an action instead of using a timer.',
				},
			],
		},
	},
]);
