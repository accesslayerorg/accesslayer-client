import path from 'node:path';
import { fileURLToPath } from 'node:url';
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import tseslint from 'typescript-eslint';
import { globalIgnores } from 'eslint/config';

const jsxA11yRules = Object.fromEntries(
	Object.entries(jsxA11y.flatConfigs.recommended.rules).map(
		([rule, options]) => [
			rule,
			Array.isArray(options)
				? options[0] === 'off'
					? options
					: ['warn', ...options.slice(1)]
				: options === 'off'
					? options
					: 'warn',
		]
	)
);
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
			jsxA11y.flatConfigs.recommended,
		],
		languageOptions: {
			ecmaVersion: 2020,
			globals: globals.browser,
			parserOptions: {
				project: './tsconfig.eslint.json',
				tsconfigRootDir: __dirname,
			},
		},
		settings: {
			'jsx-a11y': {
				components: {
					AsyncButton: 'button',
					Button: 'button',
					Checkbox: 'input',
					Input: 'input',
					Label: 'label',
					RadioGroupItem: 'input',
					Switch: 'button',
					Textarea: 'textarea',
				},
			},
		},
		rules: {
			// Existing JSX accessibility findings are ratcheted by the lint warning cap.
			...jsxA11yRules,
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
					selector: "JSXOpeningElement[name.name='img']",
					message:
						'Use the shared <Img> component (src/components/common/Img) instead of a raw <img>. It enforces width/height, lazy loading and async decoding.',
				},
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
	{
		// Safe storage (#1528): all Web Storage access must go through
		// src/lib/storage so quota errors, disabled storage and malformed
		// JSON can never break a page.
		files: ['src/**/*.{ts,tsx}'],
		ignores: [
			'src/lib/storage/**',
			'src/test/**',
			'src/**/__tests__/**',
			'src/**/*.test.{ts,tsx}',
		],
		rules: {
			'no-restricted-globals': [
				'error',
				{
					name: 'localStorage',
					message:
						'Use safeLocalStorage or getStoredValue/setStoredValue from @/lib/storage.',
				},
				{
					name: 'sessionStorage',
					message:
						'Use safeSessionStorage or getStoredValue/setStoredValue from @/lib/storage.',
				},
			],
			'no-restricted-properties': [
				'error',
				...['window', 'globalThis', 'self'].flatMap(object => [
					{
						object,
						property: 'localStorage',
						message: 'Use safeLocalStorage from @/lib/storage.',
					},
					{
						object,
						property: 'sessionStorage',
						message: 'Use safeSessionStorage from @/lib/storage.',
					},
				]),
			],
		},
	},
	{
		// The shared image components are the only places allowed to render <img>.
		files: [
			'src/components/common/Img.tsx',
			'src/components/common/ResponsiveImage.tsx',
		],
		rules: { 'no-restricted-syntax': 'off' },
	},
]);
