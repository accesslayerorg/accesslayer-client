#!/usr/bin/env node
/**
 * Blocks built-in mock / sample records in production code (#1527).
 *
 * Fixtures belong in test folders (`src/test/fixtures`, `__tests__`, `e2e`).
 * This check fails when a module-level declaration in production source is
 * named like mock data (MOCK_*, SAMPLE_*, FAKE_*, mockFoo, sampleFoo,
 * fakeFoo, INITIAL_MOCK_*), so invented records cannot ship to users again.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');

const EXCLUDED_SEGMENTS = [
	'__tests__',
	`${sep}test${sep}`,
	`${sep}mocks${sep}`,
];
const EXCLUDED_SUFFIXES = [
	'.test.ts',
	'.test.tsx',
	'.spec.ts',
	'.spec.tsx',
	'.stories.tsx',
	'.d.ts',
];

// Module-level (unindented) declarations only; local variables are ignored.
const DECLARATION =
	/^(?:export\s+)?(?:const|let|var|function)\s+((?:INITIAL_)?(?:MOCK|SAMPLE|FAKE|DUMMY)_[A-Z0-9_]+|(?:mock|sample|fake|dummy)[A-Z]\w*)\b/;

function walk(dir) {
	const files = [];
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) files.push(...walk(full));
		else if (/\.(ts|tsx)$/.test(entry)) files.push(full);
	}
	return files;
}

function isProductionFile(file) {
	const withSep = `${sep}${relative(ROOT, file)}`;
	if (EXCLUDED_SEGMENTS.some(segment => withSep.includes(segment)))
		return false;
	return !EXCLUDED_SUFFIXES.some(suffix => file.endsWith(suffix));
}

const violations = [];
for (const file of walk(SRC).filter(isProductionFile)) {
	const lines = readFileSync(file, 'utf8').split('\n');
	lines.forEach((line, index) => {
		const match = DECLARATION.exec(line);
		if (match) {
			violations.push(`${relative(ROOT, file)}:${index + 1}  ${match[1]}`);
		}
	});
}

if (violations.length > 0) {
	console.error(
		'Mock data found in production code. Move these into src/test/fixtures:'
	);
	for (const violation of violations) console.error(`  ${violation}`);
	process.exit(1);
}

console.log('check-no-mock-data: no mock records in production code.');
