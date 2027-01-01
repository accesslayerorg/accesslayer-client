import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAccount } from 'wagmi';
import CreatorDetailPage from '@/pages/CreatorDetailPage';
import { useCreatorDetail } from '@/hooks/useCreators';
import { fetchKeyFeeTier } from '@/services/keyFeeTier.service';
import type { KeyFeeTier } from '@/utils/keyFeeTier.utils';
import showToast from '@/utils/toast.util';
import { creatorKeysContractService } from '@/services/creatorKeysContract.service';

const mockSigner = { type: 'extension' as const, getPublicKey: vi.fn(), sign: vi.fn() };
vi.mock('@/hooks/useStellarWallet', () => ({
	useStellarWallet: () => ({
		address: 'GBUYERWALLET123',
		isConnected: true,
		loading: false,
		activeSigner: mockSigner,
	}),
}));
vi.mock('@/services/creatorKeysContract.service', () => ({
	creatorKeysContractService: { tradeKeys: vi.fn() },
}));

vi.mock('@/hooks/useCreators', async importOriginal => {
	const actual = await importOriginal<typeof import('@/hooks/useCreators')>();
	return {
		...actual,
		useCreatorDetail: vi.fn(),
		useSetCoCreator: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
		usePriceHistory: vi.fn(() => ({ data: [], isLoading: false })),
	};
});

// Global test setup (src/test/setup.ts) mocks wagmi; configure useAccount below.

vi.mock('@/hooks/useCreatorProfileStaleIndicator', () => ({
	useCreatorProfileStaleIndicator: () => ({
		shouldShowBadge: false,
		handleRefetch: vi.fn(),
	}),
}));

vi.mock('@/hooks/useNavigationTiming', () => ({
	useNavigationTiming: vi.fn(),
}));

vi.mock('@/hooks/usePurchaseConfetti', () => ({
	usePurchaseConfetti: vi.fn(),
}));

vi.mock('@/services/keyFeeTier.service', () => ({
	fetchKeyFeeTier: vi.fn(),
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

const mockFetchKeyFeeTier = vi.mocked(fetchKeyFeeTier);
const mockShowToast = vi.mocked(showToast);

const INITIAL_TIER: KeyFeeTier = {
	feeBps: 250,
	tierName: 'Silver',
	currentTierThreshold: 1000,
	nextTierThreshold: 5000,
	nextTierFeeBps: 150,
	volume24h: 2000,
	userVolume24h: 300,
	volumeGapToNextTier: 3000,
	isMaxTier: false,
};

const UPDATED_TIER: KeyFeeTier = {
	feeBps: 150,
	tierName: 'Gold',
	currentTierThreshold: 5000,
	nextTierThreshold: 15000,
	nextTierFeeBps: 75,
	volume24h: 7500,
	userVolume24h: 5800,
	volumeGapToNextTier: 7500,
	isMaxTier: false,
};

function renderPage() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={['/keys/creator-1']}>
				<Routes>
					<Route path="/keys/:id" element={<CreatorDetailPage />} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>
	);
}

describe('CreatorDetailPage active fee tier on trade panel', () => {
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
		vi.clearAllMocks();
		mockFetchKeyFeeTier.mockReset();
		vi.mocked(creatorKeysContractService.tradeKeys).mockResolvedValue({ success: true, txHash: 'hash', hash: 'hash' });
		window.localStorage.clear();
		vi.mocked(useAccount).mockReturnValue({
			address: 'GBUYERWALLET123' as `0x${string}`,
			isConnected: true,
			connector: undefined,
		} as unknown as ReturnType<typeof useAccount>);
		vi.mocked(useCreatorDetail).mockReturnValue({
			data: mockCreator,
			isLoading: false,
			error: null,
			isFetching: false,
			refetch: vi.fn(),
		} as unknown as ReturnType<typeof useCreatorDetail>);
	});

	it('renders fee tier chip, tooltip thresholds, user 24h volume, and progress bar, then updates after trade', async () => {
		let activeTier: KeyFeeTier = INITIAL_TIER;
		mockFetchKeyFeeTier.mockImplementation(async () => activeTier);

		renderPage();

		const chip = await screen.findByTestId('fee-tier-chip');
		expect(chip).toHaveTextContent('Silver');
		expect(screen.getByTestId('fee-tier-rate')).toHaveTextContent('2.5%');
		expect(screen.getByTestId('fee-tier-user-volume')).toHaveTextContent(
			'300 XLM'
		);
		expect(screen.getByTestId('fee-tier-progress-bar')).toHaveAttribute(
			'aria-valuenow',
			'25'
		);
		expect(screen.getByTestId('fee-tier-current-threshold')).toHaveTextContent(
			'1,000 XLM'
		);
		expect(screen.getByTestId('fee-tier-next-threshold')).toHaveTextContent(
			'5,000 XLM'
		);
		expect(screen.getByTestId('fee-tier-volume-gap')).toHaveTextContent(
			'3,000 XLM'
		);

		// Submit a trade via the Buy Key flow
		fireEvent.click(await screen.findByTestId('key-detail-buy-button'));
		const amountInput = await screen.findByTestId('trade-dialog-amount');
		fireEvent.change(amountInput, { target: { value: '1' } });
		await screen.findByTestId('buy-fee-breakdown', {}, { timeout: 5000 });

		fireEvent.click(screen.getByTestId('slippage-preset-2'));
		if (screen.queryByTestId('price-impact-override-checkbox')) {
			fireEvent.click(screen.getByTestId('price-impact-override-checkbox'));
		}

		await waitFor(() => {
			expect(screen.getByTestId('trade-dialog-confirm')).toBeEnabled();
		});
		fireEvent.click(screen.getByTestId('trade-dialog-confirm'));
		expect(
			await screen.findByTestId('trade-confirmation-modal')
		).toBeInTheDocument();
		const callsBeforeTrade = mockFetchKeyFeeTier.mock.calls.length;
		activeTier = UPDATED_TIER;
		fireEvent.click(screen.getByTestId('confirmation-modal-confirm'));

		await waitFor(
			() => {
				expect(mockShowToast.transactionSuccess).toHaveBeenCalled();
			},
			{ timeout: 5000 }
		);

		// Fee tier chip and progress bar refetch and reflect the updated tier/volume
		await waitFor(() => {
			expect(mockFetchKeyFeeTier.mock.calls.length).toBeGreaterThan(
				callsBeforeTrade
			);
			expect(screen.getByTestId('fee-tier-rate')).toHaveTextContent('1.5%');
		});
		expect(screen.getByTestId('fee-tier-chip')).toHaveTextContent('Gold');
		expect(screen.getByTestId('fee-tier-user-volume')).toHaveTextContent(
			'5,800 XLM'
		);
		expect(screen.getByTestId('fee-tier-progress-bar')).toHaveAttribute(
			'aria-valuenow',
			'25'
		);
		expect(screen.getByTestId('fee-tier-volume-gap')).toHaveTextContent(
			'7,500 XLM'
		);
	}, 15_000);

	it('renders max tier reached state when no next tier exists', async () => {
		mockFetchKeyFeeTier.mockResolvedValueOnce({
			feeBps: 50,
			tierName: 'Platinum',
			currentTierThreshold: 25000,
			nextTierThreshold: null,
			volume24h: 32000,
			userVolume24h: 4500,
			volumeGapToNextTier: null,
			isMaxTier: true,
		});

		renderPage();

		expect(await screen.findByTestId('fee-tier-rate')).toHaveTextContent(
			'0.5%'
		);
		expect(screen.getByTestId('fee-tier-max-tier-badge')).toHaveTextContent(
			'Max tier reached'
		);
		expect(screen.getByTestId('fee-tier-progress-bar')).toHaveAttribute(
			'aria-valuenow',
			'100'
		);
	});
});
