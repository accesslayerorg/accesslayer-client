import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEMO_DATA_REGISTRY } from '@/constants/demoData';

const entries = Object.entries(DEMO_DATA_REGISTRY);
const repoRoot = path.resolve(__dirname, '../../..');

describe('DEMO_DATA_REGISTRY', () => {
	it('lists at least one stub-backed feature', () => {
		expect(entries.length).toBeGreaterThan(0);
	});

	it.each(entries)(
		'%s has a kebab-case id and user-facing copy',
		(id, feature) => {
			expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
			expect(feature.label.trim()).not.toBe('');
			expect(feature.description.trim()).toMatch(/\.$/);
			expect(typeof feature.movesFunds).toBe('boolean');
		}
	);

	it.each(entries)('%s points at stub files that exist', (_id, feature) => {
		expect(feature.stubbedIn.length).toBeGreaterThan(0);

		for (const location of feature.stubbedIn) {
			// Entries may name the function after the path: "file.ts (fn)".
			const [file] = location.split(' ');
			expect(existsSync(path.join(repoRoot, file)), file).toBe(true);
		}
	});

	it('maps every simulated contract call to exactly one feature', () => {
		const owners = new Map<string, string>();

		for (const [id, feature] of entries) {
			for (const call of feature.simulatedCalls ?? []) {
				expect(owners.get(call), `${call} is listed twice`).toBeUndefined();
				owners.set(call, id);
			}
		}
	});
});
