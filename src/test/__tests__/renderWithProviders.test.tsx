import { cleanup, screen } from '@testing-library/react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';
import { useAccount, useChainId } from 'wagmi';
import { afterEach, describe, expect, it } from 'vitest';
import { useConnectedWallet } from '@/hooks/useWatchlist';
import { THEME_STORAGE_KEY, useTheme } from '@/providers/themeContext';
import {
	createTestQueryClient,
	installMatchMedia,
	renderHookWithProviders,
	renderWithProviders,
	TEST_WALLET_ADDRESS,
} from '@/test';

function RouteLocation() {
	const location = useLocation();
	return (
		<div data-testid="location">{location.pathname + location.search}</div>
	);
}

function WalletProbe() {
	const { address, isConnected } = useAccount();
	const chainId = useChainId();
	const walletKey = useConnectedWallet(state => state.walletKey);
	return (
		<output data-testid="wallet">
			{isConnected && address ? `${address}:${chainId}` : 'disconnected'}:
			{walletKey}
		</output>
	);
}

function ThemeProbe() {
	const { theme, resolvedTheme } = useTheme();
	return (
		<div data-testid="theme" data-resolved={resolvedTheme}>
			{theme}
		</div>
	);
}

describe('renderWithProviders (#1539)', () => {
	afterEach(() => {
		cleanup();
		installMatchMedia();
		document.documentElement.classList.remove('dark');
	});

	it('provides router, query client, theme and default disconnected wallet', () => {
		const { queryClient } = renderWithProviders(
			<>
				<RouteLocation />
				<ThemeProbe />
				<WalletProbe />
			</>,
			{ route: '/creator/creator-42?tab=activity' }
		);

		expect(screen.getByTestId('location')).toHaveTextContent(
			'/creator/creator-42?tab=activity'
		);
		expect(screen.getByTestId('theme')).toHaveTextContent('light');
		expect(screen.getByTestId('wallet')).toHaveTextContent(
			'disconnected:guest'
		);
		expect(queryClient.getDefaultOptions().queries?.retry).toBe(false);
	});

	it('creates a fresh query client for every render', () => {
		const first = renderWithProviders(<div>first</div>);
		first.queryClient.setQueryData(['creators', 'detail', 'creator-1'], {
			id: 'creator-1',
		});
		first.unmount();

		const second = renderWithProviders(<div>second</div>);

		expect(second.queryClient).not.toBe(first.queryClient);
		expect(
			second.queryClient.getQueryData(['creators', 'detail', 'creator-1'])
		).toBeUndefined();
	});

	it('supports custom query client and initial history entries', () => {
		const queryClient = createTestQueryClient();
		renderWithProviders(<RouteLocation />, {
			queryClient,
			initialEntries: ['/profile', '/profile/wallet-1'],
			initialIndex: 1,
		});

		expect(screen.getByTestId('location')).toHaveTextContent(
			'/profile/wallet-1'
		);
	});

	it('supports initial connected wallet state and chain', () => {
		renderWithProviders(<WalletProbe />, {
			wallet: {
				address: TEST_WALLET_ADDRESS,
				isConnected: true,
				chainId: 84532,
			},
		});

		expect(screen.getByTestId('wallet')).toHaveTextContent(
			`${TEST_WALLET_ADDRESS}:84532:${TEST_WALLET_ADDRESS.toLowerCase()}`
		);
	});

	it('applies the requested theme to storage and the document', () => {
		renderWithProviders(<ThemeProbe />, { theme: 'dark' });

		expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
		expect(document.documentElement).toHaveClass('dark');
		expect(screen.getByTestId('theme')).toHaveTextContent('dark');
	});

	it('resolves the system theme against prefers-color-scheme', () => {
		installMatchMedia({ prefersDark: true });

		renderWithProviders(<ThemeProbe />, { theme: 'system' });

		expect(screen.getByTestId('theme')).toHaveTextContent('system');
		expect(screen.getByTestId('theme')).toHaveAttribute(
			'data-resolved',
			'dark'
		);
		expect(document.documentElement).toHaveClass('dark');
	});

	it('renders hooks inside the shared provider stack', () => {
		const { result, queryClient } = renderHookWithProviders(
			() => {
				const location = useLocation();
				const { address, isConnected } = useAccount();
				const client = useQueryClient();
				return { path: location.pathname, address, isConnected, client };
			},
			{
				route: '/hooks',
				wallet: { address: TEST_WALLET_ADDRESS, chainId: 84532 },
			}
		);

		expect(result.current.path).toBe('/hooks');
		expect(result.current.address).toBe(TEST_WALLET_ADDRESS);
		expect(result.current.isConnected).toBe(true);
		expect(result.current.client).toBe(queryClient);
	});
});
