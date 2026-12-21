#!/usr/bin/env node
/**
 * Fails the build when index.html references a static asset that is missing
 * from public/ (#1532). Checks root-relative paths (/images/og-image.png) and
 * absolute URLs on the site's own origin, taken from the canonical link
 * (https://accesslayer.xyz/images/og-image.png). Module entries under /src/
 * are checked against the project root, since Vite serves them from there.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(root, 'public');
const html = readFileSync(join(root, 'index.html'), 'utf8').replace(
	/<!--[\s\S]*?-->/g,
	''
);

// Crawler files that must ship with every build.
const requiredFiles = ['robots.txt', 'sitemap.xml'];

const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]*>/i)?.[0];
const siteOrigin = canonical
	? new URL(
			canonical.match(/href=["']([^"']+)["']/i)?.[1] ?? '/',
			'http://localhost'
		).origin
	: null;

const refs = new Set();
for (const [, value] of html.matchAll(
	/\b(?:src|href|content)=["']([^"']+)["']/gi
)) {
	let pathname = null;
	if (value.startsWith('/') && !value.startsWith('//')) {
		pathname = value;
	} else if (siteOrigin && value.startsWith(`${siteOrigin}/`)) {
		pathname = new URL(value).pathname;
	}
	if (!pathname) continue;
	pathname = decodeURIComponent(pathname.split(/[?#]/)[0]);
	// Bare page URLs (canonical, og:url) are routes, not assets.
	if (pathname === '/' || !/\.[a-z0-9]+$/i.test(pathname)) continue;
	refs.add(pathname);
}

const missing = [];
for (const ref of refs) {
	const base = ref.startsWith('/src/') ? root : publicDir;
	if (!existsSync(join(base, ref)))
		missing.push(join(base === root ? '' : 'public', ref));
}
for (const file of requiredFiles) {
	if (!existsSync(join(publicDir, file))) missing.push(join('public', file));
}

if (missing.length > 0) {
	console.error(
		'Missing static assets referenced by index.html or required for crawlers:'
	);
	for (const file of missing) console.error(`  - ${file}`);
	process.exit(1);
}

console.log(
	`check-public-assets: ${refs.size} index.html asset(s) and ${requiredFiles.length} crawler file(s) found.`
);
