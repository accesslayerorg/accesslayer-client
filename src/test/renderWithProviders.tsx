import type { ReactElement } from 'react';
import {
	render,
	renderHook,
	type RenderHookOptions,
	type RenderHookResult,
	type RenderOptions,
	type RenderResult,
} from '@testing-library/react';
import {
	QueryClient,
	QueryClientProvider,
	type DefaultOptions,
} from '@tanstack/react-query';
import { MemoryRouter, type MemoryRouterProps } from 'react-router';
import { useAccount, useChainId } from 'wagmi';
import { vi } from 'vitest';
import { defaultChain } from '@/lib/web3/chains';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { THEME_STORAGE_KEY, type Theme } from '@/providers/themeContext';
import {
	resolveWatchlistWalletKey,
	useConnectedWallet,
} from '@/hooks/useWatchlist';

export interface TestWalletState {
	/** Connected wallet address. When omitted the wallet is disconnected. */
	address?: string;
	/** Defaults to `Boolean(address)`. */
	isConnected?: boolean;
	/** Chain reported by wagmi's `useChainId`. Defaults to the app chain. */
	chainId?: number;
	/** Optional connector metadata used by wallet connection logging. */
	connector?: { id?: string; name?: string } | null;
}

export interface RenderWithProvidersOptions extends Omit<
	RenderOptions,
	'wrapper'
> {
	/** Initial route passed to `MemoryRouter` when `initialEntries` is omitted. */
	route?: string;
	/** Full initial history entries override, e.g. `['/creator/1']`. */
	initialEntries?: MemoryRouterProps['initialEntries'];
	/** Index into `initialEntries` to render initially. Defaults to the last entry. */
	initialIndex?: MemoryRouterProps['initialIndex'];
	/** Custom query client. A fresh one is created per render by default. */
	queryClient?: QueryClient;
	/** Initial theme stored in localStorage and applied to `documentElement`. */
	theme?: Theme;
	/** Initial wagmi account state. Defaults to a disconnected wallet. */
	wallet?: TestWalletState | null;
}

export interface RenderWithProvidersResult extends RenderResult {
	queryClient: QueryClient;
}

export interface RenderHookWithProvidersOptions<Props> extends Omit<
	RenderHookOptions<Props>,
	'wrapper'
> {
	/** Initial route passed to `MemoryRouter` when `initialEntries` is omitted. */
	route?: string;
	/** Full initial history entries override, e.g. `['/creator/1']`. */
	initialEntries?: MemoryRouterProps['initialEntries'];
	/** Index into `initialEntries` to render initially. Defaults to the last entry. */
	initialIndex?: MemoryRouterProps['initialIndex'];
	/** Custom query client. A fresh one is created per render by default. */
	queryClient?: QueryClient;
	/** Initial theme stored in localStorage and applied to `documentElement`. */
	theme?: Theme;
	/** Initial wagmi account state. Defaults to a disconnected wallet. */
	wallet?: TestWalletState | null;
}

export interface RenderHookWithProvidersResult<
	Result,
	Props,
> extends RenderHookResult<Result, Props> {
	queryClient: QueryClient;
}

export function createTestQueryClient(
	defaultOptions?: DefaultOptions
): QueryClient {
	return new QueryClient({
		defaultOptions: {
			...defaultOptions,
			queries: {
				retry: false,
				...defaultOptions?.queries,
			},
			mutations: {
				retry: false,
				...defaultOptions?.mutations,
			},
		},
	});
}

function applyTestTheme(theme: Theme): void {
	localStorage.setItem(THEME_STORAGE_KEY, theme);

	const prefersDark =
		theme === 'system' &&
		typeof window.matchMedia === 'function' &&
		window.matchMedia('(prefers-color-scheme: dark)').matches;
	const effectiveTheme =
		theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;

	document.documentElement.classList.toggle('dark', effectiveTheme === 'dark');
}

function applyTestWallet(wallet?: TestWalletState | null): void {
	const address = wallet?.address;
	const isConnected = wallet?.isConnected ?? Boolean(address);

	const mockedUseAccount = vi.mocked(useAccount);
	if (typeof mockedUseAccount.mockReturnValue === 'function') {
		mockedUseAccount.mockReturnValue({
			address,
			isConnected,
			connector: wallet?.connector ?? undefined,
		} as unknown as ReturnType<typeof useAccount>);
	}

	const mockedUseChainId = vi.mocked(useChainId);
	if (typeof mockedUseChainId.mockReturnValue === 'function') {
		mockedUseChainId.mockReturnValue(wallet?.chainId ?? defaultChain.id);
	}

	// Keep the non-persisted watchlist wallet key aligned with the mocked
	// wagmi account so watchlist-aware components see the same wallet.
	useConnectedWallet.setState({
		walletKey: resolveWatchlistWalletKey(address),
	});
}

/**
 * Renders a component inside the app's test provider stack:
 * - a fresh React Query client per render (no cache leaks between tests)
 * - a ThemeProvider seeded with the requested theme in localStorage/document
 * - a MemoryRouter seeded with the requested initial route
 * - mocked wagmi wallet state (address, connection status, chain id)
 *
 * The theme and wallet seams mirror how the app stores/reads that state
 * (`@/providers/ThemeProvider` and wagmi's `useAccount`/`useChainId`), so
 * component tests do not need to repeat provider wiring or mock wagmi directly.
 */
export function renderWithProviders(
	ui: ReactElement,
	{
		route = '/',
		initialEntries,
		initialIndex,
		queryClient = createTestQueryClient(),
		theme = 'light',
		wallet = null,
		...renderOptions
	}: RenderWithProvidersOptions = {}
): RenderWithProvidersResult {
	applyTestTheme(theme);
	applyTestWallet(wallet);

	const resolvedEntries = initialEntries ?? [route];

	const result = render(ui, {
		wrapper: ({ children }) => (
			<QueryClientProvider client={queryClient}>
				<ThemeProvider>
					<MemoryRouter
						initialEntries={resolvedEntries}
						initialIndex={initialIndex}
					>
						{children}
					</MemoryRouter>
				</ThemeProvider>
			</QueryClientProvider>
		),
		...renderOptions,
	});

	return { ...result, queryClient };
}

export function renderHookWithProviders<Result, Props>(
	hook: (initialProps: Props) => Result,
	{
		route = '/',
		initialEntries,
		initialIndex,
		queryClient = createTestQueryClient(),
		theme = 'light',
		wallet = null,
		...hookOptions
	}: RenderHookWithProvidersOptions<Props> = {}
): RenderHookWithProvidersResult<Result, Props> {
	applyTestTheme(theme);
	applyTestWallet(wallet);

	const resolvedEntries = initialEntries ?? [route];

	const result = renderHook(hook, {
		wrapper: ({ children }) => (
			<QueryClientProvider client={queryClient}>
				<ThemeProvider>
					<MemoryRouter
						initialEntries={resolvedEntries}
						initialIndex={initialIndex}
					>
						{children}
					</MemoryRouter>
				</ThemeProvider>
			</QueryClientProvider>
		),
		...hookOptions,
	});

	return { ...result, queryClient };
}
