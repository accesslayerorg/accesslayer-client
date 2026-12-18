import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';
import { installMatchMedia, installStorageStub } from './browserMocks';

vi.mock('wagmi', async importOriginal => {
	const actual = await importOriginal<typeof import('wagmi')>();
	const { defaultChain } = await import('@/lib/web3/chains');

	return {
		...actual,
		useAccount: vi.fn(() => ({
			address: undefined,
			isConnected: false,
			connector: undefined,
		})),
		useChainId: vi.fn(() => defaultChain.id),
		useConnect: vi.fn(() => ({
			connect: vi.fn(),
			connectAsync: vi.fn(),
			connectors: [],
			error: null,
			isPending: false,
		})),
		useDisconnect: vi.fn(() => ({
			disconnect: vi.fn(),
			disconnectAsync: vi.fn(),
		})),
		useReconnect: vi.fn(() => ({
			reconnect: vi.fn(),
			reconnectAsync: vi.fn(),
			connectors: [],
		})),
	};
});

// Node 22+ experimental localStorage/sessionStorage polyfill and jsdom's
// missing matchMedia are installed once for every test suite. Individual
// suites can still override either stub when a case needs different behaviour.
if (typeof window !== 'undefined') {
	try {
		installStorageStub('localStorage');
		installStorageStub('sessionStorage');
	} catch {
		// ignore if already non-configurable
	}
	installMatchMedia();

	if (!globalThis.ResizeObserver) {
		class MockResizeObserver {
			observe() {}
			unobserve() {}
			disconnect() {}
		}
		globalThis.ResizeObserver = MockResizeObserver;
		window.ResizeObserver = MockResizeObserver;
	}
}
