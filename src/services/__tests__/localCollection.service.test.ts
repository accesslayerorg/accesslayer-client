import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	readLocalCollection,
	resetLocalCollection,
	writeLocalCollection,
} from '../localCollection.service';
import { safeLocalStorage } from '@/lib/storage';

interface DemoItem {
	id: string;
	name: string;
}

const PREFIX = 'accesslayer:';
const ITEM: DemoItem = { id: 'demo-1', name: 'Demo collection item' };

beforeEach(() => {
	window.localStorage.clear();
	vi.restoreAllMocks();
});

describe('readLocalCollection', () => {
	it('seeds and persists an empty store', () => {
		const seed = vi.fn(() => [ITEM]);

		const result = readLocalCollection('demo', seed);

		expect(result).toEqual([ITEM]);
		expect(seed).toHaveBeenCalledTimes(1);
		expect(window.localStorage.getItem(`${PREFIX}demo`)).toBe(
			JSON.stringify([ITEM])
		);
	});

	it('returns stored arrays without calling the seed', () => {
		const stored = [{ id: 'stored-1', name: 'Persisted item' }];
		window.localStorage.setItem(`${PREFIX}demo`, JSON.stringify(stored));
		const seed = vi.fn(() => [ITEM]);

		expect(readLocalCollection('demo', seed)).toEqual(stored);
		expect(seed).not.toHaveBeenCalled();
	});

	it('replaces valid JSON that is not an array with the seed', () => {
		window.localStorage.setItem(`${PREFIX}demo`, JSON.stringify({ not: 'array' }));

		expect(readLocalCollection('demo', () => [ITEM])).toEqual([ITEM]);
		expect(window.localStorage.getItem(`${PREFIX}demo`)).toBe(
			JSON.stringify([ITEM])
		);
	});

	it('falls back to the seed when stored JSON is malformed', () => {
		window.localStorage.setItem(`${PREFIX}demo`, '{not-valid-json');
		const seed = vi.fn(() => [ITEM]);

		expect(readLocalCollection('demo', seed)).toEqual([ITEM]);
		expect(seed).toHaveBeenCalledTimes(1);
	});

	it('falls back to the seed when storage reads throw', () => {
		vi.spyOn(safeLocalStorage, 'getItem').mockImplementation(() => {
			throw new Error('storage blocked');
		});
		const setItem = vi.spyOn(safeLocalStorage, 'setItem');
		const seed = vi.fn(() => [ITEM]);

		expect(readLocalCollection('demo', seed)).toEqual([ITEM]);
		expect(seed).toHaveBeenCalledTimes(1);
		expect(setItem).not.toHaveBeenCalled();
	});
});

describe('writeLocalCollection', () => {
	it('writes JSON under the accesslayer prefix', () => {
		writeLocalCollection('demo', [ITEM, { id: 'demo-2', name: 'Second' }]);

		expect(window.localStorage.getItem(`${PREFIX}demo`)).toBe(
			JSON.stringify([ITEM, { id: 'demo-2', name: 'Second' }])
		);
		expect(window.localStorage.getItem('demo')).toBeNull();
	});

	it('overwrites an existing collection', () => {
		writeLocalCollection('demo', [ITEM]);
		writeLocalCollection('demo', []);

		expect(window.localStorage.getItem(`${PREFIX}demo`)).toBe('[]');
	});

	it('does not throw or write when the value cannot be serialized', () => {
		writeLocalCollection('demo', [ITEM]);
		const circular: Record<string, unknown> = { id: 'loop' };
		circular.self = circular;
		const setItem = vi.spyOn(safeLocalStorage, 'setItem');

		expect(() =>
			writeLocalCollection('demo', [circular as unknown as DemoItem])
		).not.toThrow();
		expect(setItem).not.toHaveBeenCalled();
		expect(window.localStorage.getItem(`${PREFIX}demo`)).toBe(
			JSON.stringify([ITEM])
		);
	});

	it('swallows storage write errors', () => {
		vi.spyOn(safeLocalStorage, 'setItem').mockImplementation(() => {
			throw new Error('quota exceeded');
		});

		expect(() => writeLocalCollection('demo', [ITEM])).not.toThrow();
	});
});

describe('resetLocalCollection', () => {
	it('removes only the prefixed collection', () => {
		writeLocalCollection('demo', [ITEM]);
		window.localStorage.setItem('unrelated', 'keep-me');

		resetLocalCollection('demo');

		expect(window.localStorage.getItem(`${PREFIX}demo`)).toBeNull();
		expect(window.localStorage.getItem('unrelated')).toBe('keep-me');
	});

	it('seeds again after a reset', () => {
		writeLocalCollection('demo', [ITEM]);
		resetLocalCollection('demo');

		const fresh = readLocalCollection('demo', () => [
			{ id: 'fresh-1', name: 'Fresh seed' },
		]);

		expect(fresh).toEqual([{ id: 'fresh-1', name: 'Fresh seed' }]);
	});

	it('swallows storage removal errors', () => {
		vi.spyOn(safeLocalStorage, 'removeItem').mockImplementation(() => {
			throw new Error('storage blocked');
		});

		expect(() => resetLocalCollection('demo')).not.toThrow();
	});
});
