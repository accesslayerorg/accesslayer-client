// This module is the single place allowed to touch Web Storage directly;
// see the storage lint rule in eslint.config.js.
import type { ZodType } from 'zod';

/**
 * Safe Web Storage wrapper (#1528).
 *
 * Every read and write goes through here so that quota errors, private
 * browsing restrictions, disabled storage and malformed JSON can never break
 * a page. When the real storage is unavailable, values are kept in an
 * in-memory map for the rest of the session so the app keeps working.
 *
 * The underlying storage is resolved lazily on every call, so test suites
 * that replace `window.localStorage` with a stub are honoured.
 */

export type StorageArea = 'local' | 'session';

/** A `Storage`-compatible object whose methods never throw. */
export interface SafeStorage extends Storage {
	/** Every key currently stored. */
	keys(): string[];
	/** Whether the real browser storage is being used (vs. memory fallback). */
	isPersistent(): boolean;
}

function resolveNative(area: StorageArea): Storage | null {
	try {
		if (typeof window === 'undefined') return null;
		const storage =
			area === 'local' ? window.localStorage : window.sessionStorage;
		return storage ?? null;
	} catch {
		// Accessing the property itself throws in some sandboxed iframes and
		// when cookies/storage are blocked by the browser.
		return null;
	}
}

function createSafeStorage(area: StorageArea): SafeStorage {
	const memory = new Map<string, string>();
	let degraded = false;

	const native = (): Storage | null => (degraded ? null : resolveNative(area));

	const markDegraded = (error: unknown, op: string, key?: string) => {
		if (import.meta.env?.DEV) {
			console.warn(
				`[safeStorage] ${area}Storage.${op}${key ? `("${key}")` : ''} failed; using memory fallback.`,
				error
			);
		}
	};

	const safe: SafeStorage = {
		get length() {
			const store = native();
			if (store) {
				try {
					return store.length;
				} catch {
					/* fall through */
				}
			}
			return memory.size;
		},

		key(index: number) {
			return safe.keys()[index] ?? null;
		},

		keys() {
			const store = native();
			if (store) {
				try {
					const result: string[] = [];
					for (let i = 0; i < store.length; i++) {
						const k = store.key(i);
						if (k !== null) result.push(k);
					}
					for (const k of memory.keys()) {
						if (!result.includes(k)) result.push(k);
					}
					return result;
				} catch {
					/* fall through */
				}
			}
			return [...memory.keys()];
		},

		getItem(key: string) {
			if (memory.has(key)) return memory.get(key) ?? null;
			const store = native();
			if (!store) return null;
			try {
				return store.getItem(key);
			} catch (error) {
				markDegraded(error, 'getItem', key);
				return null;
			}
		},

		setItem(key: string, value: string) {
			const store = native();
			if (store) {
				try {
					store.setItem(key, String(value));
					memory.delete(key);
					return;
				} catch (error) {
					// Quota exceeded or storage blocked: keep the value in memory.
					markDegraded(error, 'setItem', key);
				}
			}
			memory.set(key, String(value));
		},

		removeItem(key: string) {
			memory.delete(key);
			const store = native();
			if (!store) return;
			try {
				store.removeItem(key);
			} catch (error) {
				markDegraded(error, 'removeItem', key);
			}
		},

		clear() {
			memory.clear();
			const store = native();
			if (!store) return;
			try {
				store.clear();
			} catch (error) {
				markDegraded(error, 'clear');
			}
		},

		isPersistent() {
			const store = native();
			if (!store) return false;
			try {
				const probe = '__accesslayer_storage_probe__';
				store.setItem(probe, '1');
				store.removeItem(probe);
				return true;
			} catch {
				return false;
			}
		},
	};

	// Exposed for tests that need to simulate a fully unavailable storage.
	Object.defineProperty(safe, '__setDegraded', {
		value: (next: boolean) => {
			degraded = next;
		},
		enumerable: false,
	});

	return safe;
}

/** Never-throwing replacement for `window.localStorage`. */
export const safeLocalStorage: SafeStorage = createSafeStorage('local');
/** Never-throwing replacement for `window.sessionStorage`. */
export const safeSessionStorage: SafeStorage = createSafeStorage('session');

function areaStorage(area: StorageArea): SafeStorage {
	return area === 'local' ? safeLocalStorage : safeSessionStorage;
}

export interface StorageOptions {
	/** Which storage area to use. Defaults to `local`. */
	area?: StorageArea;
}

/**
 * Reads and validates a JSON value. Missing keys, malformed JSON and values
 * that fail schema validation all return `fallback`; malformed entries are
 * removed so they cannot break the page again on the next load.
 */
export function getStoredValue<T>(
	key: string,
	schema: ZodType<T>,
	fallback: T,
	options: StorageOptions = {}
): T {
	const storage = areaStorage(options.area ?? 'local');
	const raw = storage.getItem(key);
	if (raw === null) return fallback;

	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		storage.removeItem(key);
		return fallback;
	}

	const result = schema.safeParse(parsed);
	if (!result.success) {
		storage.removeItem(key);
		return fallback;
	}
	return result.data;
}

/** Serialises and stores a JSON value. Returns `false` when it could not be written. */
export function setStoredValue<T>(
	key: string,
	value: T,
	options: StorageOptions = {}
): boolean {
	let serialized: string;
	try {
		serialized = JSON.stringify(value);
	} catch {
		return false;
	}
	areaStorage(options.area ?? 'local').setItem(key, serialized);
	return true;
}

/** Removes a stored value. */
export function removeStoredValue(
	key: string,
	options: StorageOptions = {}
): void {
	areaStorage(options.area ?? 'local').removeItem(key);
}

/** Reads a raw string value. */
export function getStoredString(
	key: string,
	options: StorageOptions = {}
): string | null {
	return areaStorage(options.area ?? 'local').getItem(key);
}

/** Writes a raw string value. */
export function setStoredString(
	key: string,
	value: string,
	options: StorageOptions = {}
): void {
	areaStorage(options.area ?? 'local').setItem(key, value);
}
