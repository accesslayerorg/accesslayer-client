import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/providers/ThemeProvider';

// jsdom polyfills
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

	if (typeof window.matchMedia !== 'function') {
		Object.defineProperty(window, 'matchMedia', {
			writable: true,
			value: (query: string) => ({
				matches: false,
				media: query,
				onchange: null,
				addListener: () => {},
				removeListener: () => {},
				addEventListener: () => {},
				removeEventListener: () => {},
				dispatchEvent: () => false,
			}),
		});
	}

	// Minimal canvas stub for jsdom
	const canvasProto = (window as unknown as { HTMLCanvasElement?: { prototype: Record<string, unknown> } }).HTMLCanvasElement?.prototype;
	if (canvasProto && typeof canvasProto.getContext !== 'function') {
		(canvasProto as Record<string, unknown>).getContext = () => ({
			fillRect: () => {},
			clearRect: () => {},
			getImageData: () => ({ data: [] }),
			putImageData: () => {},
			createImageData: () => [],
			setTransform: () => {},
			drawImage: () => {},
			save: () => {},
			restore: () => {},
			beginPath: () => {},
			moveTo: () => {},
			lineTo: () => {},
			closePath: () => {},
			stroke: () => {},
			translate: () => {},
			scale: () => {},
			rotate: () => {},
			arc: () => {},
			fill: () => {},
			measureText: () => ({ width: 0 }),
			transform: () => {},
			rect: () => {},
			clip: () => {},
		});
	}
}

vi.mock('wagmi', async importOriginal => {
	const actual = await importOriginal<typeof import('wagmi')>();
	return {
		...actual,
		useAccount: vi.fn(() => ({
			address: undefined,
			isConnected: false,
		})),
		useChainId: vi.fn(() => 0),
		useClient: vi.fn(() => undefined),
		usePublicClient: vi.fn(() => undefined),
		useWalletClient: vi.fn(() => ({ data: undefined })),
		useConnect: vi.fn(() => ({
			connect: vi.fn(),
			connectors: [],
			isPending: false,
		})),
		useDisconnect: vi.fn(() => ({ disconnect: vi.fn() })),
		useReconnect: vi.fn(() => ({ reconnect: vi.fn(), connectors: [] })),
		useSwitchChain: vi.fn(() => ({
			switchChain: vi.fn(),
			isPending: false,
		})),
		useConnectorClient: vi.fn(() => ({ data: undefined, isLoading: false })),
		useSigner: vi.fn(() => ({ data: undefined })),
		useBalance: vi.fn(() => ({ data: undefined, isLoading: false })),
		useReadContract: vi.fn(() => ({ data: undefined, isLoading: false })),
		useWriteContract: vi.fn(() => ({
			writeContract: vi.fn(),
			isPending: false,
		})),
		useWaitForTransactionReceipt: vi.fn(() => ({
			isLoading: false,
			isSuccess: false,
		})),
	};
});

vi.mock('framer-motion', async () => {
	const React = await import('react');
	const passthrough = (tag: string) => ({ children, ...props }: Record<string, unknown>) =>
		React.createElement(tag, props, children);
	const motion = new Proxy(
		{},
		{
			get: (_target: unknown, prop: string | symbol) =>
				passthrough(typeof prop === 'string' ? prop : 'div'),
		}
	);
	return {
		motion,
		AnimatePresence: ({ children }: { children?: ReactNode }) =>
			React.createElement(React.Fragment, null, children),
		LayoutGroup: ({ children }: { children?: ReactNode }) =>
			React.createElement(React.Fragment, null, children),
	};
});

vi.mock('@testing-library/react', async () => {
	const actual = await vi.importActual<typeof import('@testing-library/react')>(
		'@testing-library/react'
	);
	return {
		...actual,
		render: (ui: unknown, options?: Record<string, unknown>) => {
			const { wrapper: UserWrapper, ...rest } = options ?? {};
			const queryClient = new QueryClient({
				defaultOptions: { queries: { retry: false, gcTime: 0 } },
			});
			const Combined = ({ children }: { children: ReactNode }) =>
				createElement(
					ThemeProvider,
					null,
					createElement(
						QueryClientProvider,
						{ client: queryClient },
						UserWrapper ? createElement(UserWrapper as React.ComponentType<{ children: ReactNode }>, null, children) : children
					)
				);
			return actual.render(ui, { ...rest, wrapper: Combined });
		},
	};
});