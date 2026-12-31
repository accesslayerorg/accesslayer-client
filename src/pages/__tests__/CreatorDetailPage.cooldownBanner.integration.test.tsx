import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWalletHoldings } from '@/hooks/useWallet';
import CreatorDetailPage from '../CreatorDetailPage';
import { useCreatorDetail } from '@/hooks/useCreators';
import { courseService } from '@/services/course.service';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/hooks/useCreators', async importOriginal => {
	const actual = await importOriginal<typeof import('@/hooks/useCreators')>();
	return {
		...actual,
		useCreatorDetail: vi.fn(),
		useSetCoCreator: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
	};
});

// A connected wallet: the cooldown is fetched per connected wallet (#915).
// A connected wallet: the cooldown is fetched per connected wallet. The
// page tree is rendered without a WagmiProvider, so every wagmi hook it
// reaches is stubbed.
vi.mock('wagmi', () => ({
	useAccount: vi.fn(() => ({ address: 'GBUYERWALLET', isConnected: true })),
	useChainId: vi.fn(() => 1),
	useClient: vi.fn(() => undefined),
	useConnect: vi.fn(() => ({ connect: vi.fn(), connectors: [] })),
	useConnectorClient: vi.fn(() => ({ data: undefined })),
	useDisconnect: vi.fn(() => ({ disconnect: vi.fn() })),
	useReconnect: vi.fn(() => ({ reconnect: vi.fn() })),
}));

vi.mock('@/hooks/useCreatorProfileStaleIndicator', () => ({
	useCreatorProfileStaleIndicator: () => ({
		shouldShowBadge: false,
		handleRefetch: vi.fn(),
	}),
}));

vi.mock('@/hooks/useNavigationTiming', () => ({
	useNavigationTiming: vi.fn(),
}));

// The wallet holds keys so the Sell button renders too.
vi.mock('@/hooks/useWallet', async importOriginal => {
	const actual = await importOriginal<typeof import('@/hooks/useWallet')>();
	return {
		...actual,
		useWalletHoldings: vi.fn(),
		useTradeMutation: vi.fn(() => ({ mutateAsync: vi.fn() })),
	};
});

vi.mock('@/hooks/usePurchaseConfetti', () => ({
	usePurchaseConfetti: vi.fn(),
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		message: vi.fn(),
		success: vi.fn(),
		error: vi.fn(),
		loading: vi.fn(),
		transactionSuccess: vi.fn(),
	},
}));

vi.mock('@/services/course.service', async importOriginal => {
	const actual =
		await importOriginal<typeof import('@/services/course.service')>();
	return {
		...actual,
		courseService: {
			...actual.courseService,
			getTradeCooldownStatus: vi.fn(),
			getKeyWalletCooldown: vi.fn(),
		},
	};
});

const mockGetTradeCooldownStatus = vi.mocked(
	courseService.getTradeCooldownStatus
);
const mockGetKeyWalletCooldown = vi.mocked(courseService.getKeyWalletCooldown);

const createTestQueryClient = () =>
	new QueryClient({
		defaultOptions: {
			queries: {
				retry: false,
			},
		},
	});

const renderPage = () =>
	render(
		<QueryClientProvider client={createTestQueryClient()}>
			<MemoryRouter initialEntries={['/creators/creator-1']}>
				<Routes>
					<Route path="/creators/:id" element={<CreatorDetailPage />} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>
	);

describe('CreatorDetailPage trade cooldown banner (#1653)', () => {
	const mockCreator = {
		id: 'creator-1',
		title: 'Alex Rivers',
		description: 'Digital Artist & Illustrator',
		price: 0.1,
		priceStroops: 1_000_000,
		instructorId: 'inst-1',
		socialHandle: 'alexrivers',
		isVerified: true,
		thumbnail: 'https://example.com/avatar.jpg',
		category: 'Art',
		level: 'BEGINNER' as const,
		creatorFeeBps: 0,
		protocolFeeBps: 0,
		creatorShareSupply: 50,
		volume24h: 10_000_000,
	};

	beforeEach(() => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		vi.clearAllMocks();
		window.localStorage.clear();
		mockGetTradeCooldownStatus.mockResolvedValue(null);
		vi.mocked(useCreatorDetail).mockReturnValue({
			data: mockCreator,
			isLoading: false,
			error: null,
			isFetching: false,
			refetch: vi.fn(),
		} as unknown as ReturnType<typeof useCreatorDetail>);
		vi.mocked(useWalletHoldings).mockReturnValue({
			data: [{ creatorId: 'creator-1', quantity: 3 }],
		} as unknown as ReturnType<typeof useWalletHoldings>);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('fetches GET /keys/:id/cooldown/:wallet and shows the banner with an MM:SS countdown', async () => {
		mockGetKeyWalletCooldown.mockResolvedValue({
			remaining_seconds: 125,
			cooldown_seconds: 300,
		});

		renderPage();

		await waitFor(() => {
			expect(mockGetKeyWalletCooldown).toHaveBeenCalledWith(
				'creator-1',
				'GBUYERWALLET'
			);
		});
		const clock = await screen.findByTestId('trade-cooldown-banner-clock');
		expect(clock).toHaveTextContent('02:05');
		// The per-wallet answer is authoritative, so the key-level endpoint
		// is not consulted.
		expect(mockGetTradeCooldownStatus).not.toHaveBeenCalled();

		await act(async () => {
			vi.advanceTimersByTime(1000);
		});
		expect(
			screen.getByTestId('trade-cooldown-banner-clock')
		).toHaveTextContent('02:04');
	});

	it('disables Buy and Sell with a tooltip explaining the cooldown', async () => {
		mockGetKeyWalletCooldown.mockResolvedValue({
			remaining_seconds: 90,
			cooldown_seconds: 300,
		});

		renderPage();

		await screen.findByTestId('trade-cooldown-banner');
		await waitFor(() => {
			expect(screen.getByTestId('key-detail-buy-button')).toBeDisabled();
			expect(screen.getByTestId('key-detail-sell-button')).toBeDisabled();
		});

		const tooltips = screen
			.getAllByRole('tooltip')
			.map(t => t.textContent ?? '');
		const cooldownTips = tooltips.filter(t =>
			t.includes('You can trade this key again in')
		);
		// One on Buy, one on Sell.
		expect(cooldownTips.length).toBeGreaterThanOrEqual(2);
		for (const tip of cooldownTips) {
			expect(tip).toContain(
				'5m 00s cooldown between trades, set by the creator'
			);
		}
	});

	it('clears the banner and re-enables Buy and Sell when the cooldown elapses', async () => {
		mockGetKeyWalletCooldown.mockResolvedValue({
			remaining_seconds: 2,
			cooldown_seconds: 60,
		});

		renderPage();

		await screen.findByTestId('trade-cooldown-banner');
		expect(screen.getByTestId('key-detail-sell-button')).toBeDisabled();

		await act(async () => {
			vi.advanceTimersByTime(3000);
		});

		await waitFor(() => {
			expect(screen.queryByTestId('trade-cooldown-banner')).toBeNull();
		});
		expect(screen.getByTestId('key-detail-buy-button')).toBeEnabled();
		expect(screen.getByTestId('key-detail-buy-button')).toHaveTextContent(
			'Buy Key'
		);
		expect(screen.getByTestId('key-detail-sell-button')).toBeEnabled();
		// No reload: the cooldown was fetched only once.
		expect(mockGetKeyWalletCooldown).toHaveBeenCalledTimes(1);
	});

	it('shows no banner when remaining_seconds is 0', async () => {
		mockGetKeyWalletCooldown.mockResolvedValue({ remaining_seconds: 0 });

		renderPage();

		await waitFor(() => {
			expect(mockGetKeyWalletCooldown).toHaveBeenCalled();
		});
		await waitFor(() => {
			expect(screen.getByTestId('key-detail-buy-button')).toBeEnabled();
		});
		expect(screen.queryByTestId('trade-cooldown-banner')).toBeNull();
		expect(screen.getByTestId('key-detail-sell-button')).toBeEnabled();
	});
});
