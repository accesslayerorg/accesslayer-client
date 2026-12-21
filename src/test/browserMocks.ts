import { vi } from 'vitest';

/**
 * Installs a spec-compliant in-memory Storage implementation.
 *
 * Newer Node versions expose a global WebStorage `localStorage` that shadows
 * jsdom's implementation and has no working methods. Installing an explicit
 * stub keeps tests deterministic across Node versions.
 */
export function installStorageStub(
	property: 'localStorage' | 'sessionStorage'
): Storage {
	const store = new Map<string, string>();
	const storage: Storage = {
		getItem: (key: string) => store.get(String(key)) ?? null,
		setItem: (key: string, value: string) => {
			store.set(String(key), String(value));
		},
		removeItem: (key: string) => {
			store.delete(String(key));
		},
		clear: () => store.clear(),
		key: (index: number) => Array.from(store.keys())[index] ?? null,
		get length() {
			return store.size;
		},
	};

	Object.defineProperty(window, property, {
		configurable: true,
		writable: true,
		value: storage,
	});
	Object.defineProperty(globalThis, property, {
		configurable: true,
		writable: true,
		value: storage,
	});

	return storage;
}

export interface MatchMediaOptions {
	/** Whether `(prefers-color-scheme: dark)` should match. */
	prefersDark?: boolean;
}

/**
 * Installs a jsdom-friendly `window.matchMedia` stub.
 *
 * jsdom does not implement `matchMedia`; components and hooks (notably the
 * theme hook) call it during render and subscribe to change events.
 */
export function installMatchMedia({
	prefersDark = false,
}: MatchMediaOptions = {}): void {
	Object.defineProperty(window, 'matchMedia', {
		writable: true,
		configurable: true,
		value: vi.fn().mockImplementation((query: string) => ({
			matches:
				prefersDark &&
				typeof query === 'string' &&
				query.includes('prefers-color-scheme: dark'),
			media: query,
			onchange: null,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			addListener: vi.fn(),
			removeListener: vi.fn(),
			dispatchEvent: vi.fn(),
		})),
	});
}

/**
 * Installs a minimal IntersectionObserver implementation for tests that render
 * components using infinite-scroll sentinels.
 */
export function installIntersectionObserverStub(): void {
	class NoopIntersectionObserver implements IntersectionObserver {
		root = null;
		rootMargin = '';
		thresholds: readonly number[] = [];
		observe = vi.fn();
		unobserve = vi.fn();
		disconnect = vi.fn();
		takeRecords = vi.fn(() => []);
	}

	vi.stubGlobal('IntersectionObserver', NoopIntersectionObserver);
}
