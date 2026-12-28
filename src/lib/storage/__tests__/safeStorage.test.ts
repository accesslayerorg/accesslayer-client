import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
	getStoredValue,
	runStorageMigrations,
	safeLocalStorage,
	setStoredValue,
	STORAGE_KEYS,
} from '@/lib/storage';

const schema = z.object({ count: z.number() });

describe('safe storage (#1528)', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		safeLocalStorage.clear();
	});

	it('round-trips validated values', () => {
		setStoredValue('test:key', { count: 3 });
		expect(getStoredValue('test:key', schema, { count: 0 })).toEqual({
			count: 3,
		});
	});

	it('returns the fallback and clears malformed JSON', () => {
		safeLocalStorage.setItem('test:key', '{not json');
		expect(getStoredValue('test:key', schema, { count: 0 })).toEqual({
			count: 0,
		});
		expect(safeLocalStorage.getItem('test:key')).toBeNull();
	});

	it('returns the fallback for values that fail validation', () => {
		safeLocalStorage.setItem('test:key', JSON.stringify({ count: 'many' }));
		expect(getStoredValue('test:key', schema, { count: 0 })).toEqual({
			count: 0,
		});
	});

	it('keeps working in memory when storage throws', () => {
		vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota exceeded', 'QuotaExceededError');
		});
		expect(() => safeLocalStorage.setItem('test:key', 'v')).not.toThrow();
		expect(safeLocalStorage.getItem('test:key')).toBe('v');
	});

	it('migrates legacy keys once without losing data', () => {
		safeLocalStorage.setItem('paper_portfolio', '{"balance":5}');
		const applied = runStorageMigrations();
		expect(applied).toContain('2026-12-paper-portfolio');
		expect(safeLocalStorage.getItem(STORAGE_KEYS.paperPortfolio)).toBe(
			'{"balance":5}'
		);
		expect(safeLocalStorage.getItem('paper_portfolio')).toBeNull();
		expect(runStorageMigrations()).toEqual([]);
	});
});
