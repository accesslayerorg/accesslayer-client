import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react-swc';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Build identity, resolved locally at build time with no network access.
// The version comes from package.json. The commit comes from the CI or
// hosting environment when present, otherwise from the local git
// checkout. When neither is available the build is marked `dev`.
function resolveBuildVersion(): string {
	try {
		const pkg = JSON.parse(
			readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8')
		) as { version?: unknown };
		return typeof pkg.version === 'string' && pkg.version.trim()
			? pkg.version.trim()
			: '0.0.0';
	} catch {
		return '0.0.0';
	}
}

function resolveBuildCommit(): string {
	const fromEnv = [
		process.env.VITE_COMMIT_SHA,
		process.env.COMMIT_SHA,
		process.env.VERCEL_GIT_COMMIT_SHA,
		process.env.GITHUB_SHA,
		process.env.COMMIT_REF,
	].find(value => value && /^[0-9a-f]{7,40}$/i.test(value.trim()));
	if (fromEnv) return fromEnv.trim();

	try {
		const head = execFileSync('git', ['rev-parse', 'HEAD'], {
			cwd: __dirname,
			encoding: 'utf-8',
		}).trim();
		return /^[0-9a-f]{7,40}$/i.test(head) ? head : 'dev';
	} catch {
		return 'dev';
	}
}

const buildVersion = resolveBuildVersion();
const buildCommit = resolveBuildCommit();

// Emitted next to the bundle so a running tab can tell whether a newer
// build has been deployed since it loaded.
function buildInfoFilePlugin(): Plugin {
	return {
		name: 'build-info-file',
		generateBundle() {
			this.emitFile({
				type: 'asset',
				fileName: 'version.json',
				source: JSON.stringify({
					version: buildVersion,
					commit: buildCommit,
				}),
			});
		},
	};
}

const BUFFER_VIRTUAL_ID = 'virtual:buffer-polyfill';
const RESOLVED_BUFFER_VIRTUAL_ID = '\0' + BUFFER_VIRTUAL_ID;

function resolveBufferPolyfillEntry(): string | null {
	try {
		const localRequire = createRequire(import.meta.url);
		const freighterRequire = createRequire(
			localRequire.resolve('@stellar/freighter-api/package.json')
		);
		return freighterRequire.resolve('buffer/');
	} catch {
		return null;
	}
}

function bufferPolyfillPlugin(): Plugin {
	const bufferEntry = resolveBufferPolyfillEntry();
	return {
		name: 'buffer-polyfill',
		enforce: 'pre',
		resolveId(id) {
			if (id === BUFFER_VIRTUAL_ID) return RESOLVED_BUFFER_VIRTUAL_ID;
			return null;
		},
		load(id) {
			if (id !== RESOLVED_BUFFER_VIRTUAL_ID) return null;
			if (!bufferEntry) return '';
			return [
				`import * as bufferModule from ${JSON.stringify(bufferEntry)};`,
				`const BufferImpl = bufferModule.Buffer ?? bufferModule.default?.Buffer;`,
				`if (typeof globalThis.Buffer === 'undefined' && BufferImpl) { globalThis.Buffer = BufferImpl; }`,
				`if (typeof globalThis.global === 'undefined') { globalThis.global = globalThis; }`,
			].join('\n');
		},
		transform(code, id) {
			if (!bufferEntry) return null;
			const normalizedId = id.replace(/\\/g, '/').split('?')[0];
			if (normalizedId.endsWith('/src/main.tsx')) {
				return {
					code: `import '${BUFFER_VIRTUAL_ID}';\n${code}`,
					map: null,
				};
			}
			return null;
		},
	};
}

// https://vite.dev/config/
export default defineConfig({
	define: {
		__APP_VERSION__: JSON.stringify(buildVersion),
		__APP_COMMIT__: JSON.stringify(buildCommit),
	},
	plugins: [
		bufferPolyfillPlugin(),
		buildInfoFilePlugin(),
		react(),
		tailwindcss(),
		VitePWA({
			registerType: 'autoUpdate',
			includeAssets: [
				'icons/logo.svg',
				'accesslayer-client.png',
				'images/hero-bg.avif',
				'images/noise.png',
			],
			manifest: false,
			workbox: {
				globPatterns: ['**/*.{js,css,html,ico,png,svg,avif,woff2}'],
				maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
				// #1532: let crawler files reach the network instead of the SPA shell.
				navigateFallbackDenylist: [/^\/robots\.txt$/, /^\/sitemap\.xml$/],
				runtimeCaching: [
					{
						urlPattern: ({ url, request }) => {
							if (request.method !== 'GET') return false;
							const pathname = url.pathname;
							// Exclude authenticated and personal responses from shared caches
							if (
								pathname.includes('/auth') ||
								pathname.includes('/user') ||
								pathname.includes('/wallet') ||
								pathname.includes('/personal') ||
								pathname.includes('/account') ||
								pathname.includes('/session') ||
								pathname.includes('/orders') ||
								pathname.includes('/portfolio') ||
								pathname.includes('/notifications')
							) {
								return false;
							}
							return pathname.startsWith('/api/');
						},
						handler: 'StaleWhileRevalidate',
						options: {
							cacheName: 'public-api-cache',
							cacheableResponse: {
								statuses: [0, 200],
							},
							expiration: {
								maxEntries: 100,
								maxAgeSeconds: 24 * 60 * 60,
							},
						},
					},
				],
			},
		}),
	],
	resolve: {
		alias: {
			'@': path.resolve(__dirname, './src'),
		},
	},
	server: {
		proxy: {
			'/api': {
				target: process.env.VITE_BACKEND_URL || 'http://localhost:3000',
				changeOrigin: true,
				secure: true,
			},
		},
	},
});
