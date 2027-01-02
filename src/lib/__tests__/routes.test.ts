import { describe, expect, it } from 'vitest';
import { creatorPath, creatorDashboardPath } from '../routes';

describe('creatorPath', () => {
	it('builds the canonical creator detail URL', () => {
		expect(creatorPath('alice')).toBe('/creators/alice');
	});

	it('handles IDs that contain hyphens', () => {
		expect(creatorPath('alice-bob')).toBe('/creators/alice-bob');
	});

	it('handles numeric-looking IDs', () => {
		expect(creatorPath('42')).toBe('/creators/42');
	});
});

describe('creatorDashboardPath', () => {
	it('builds the canonical creator dashboard URL', () => {
		expect(creatorDashboardPath('alice')).toBe('/creators/alice/dashboard');
	});

	it('handles IDs that contain hyphens', () => {
		expect(creatorDashboardPath('alice-bob')).toBe('/creators/alice-bob/dashboard');
	});
});
