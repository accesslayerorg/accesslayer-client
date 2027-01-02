import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CreatorDetailPage from '../CreatorDetailPage';
import { useCreatorDetail } from '@/hooks/useCreators';
import { useTradeMutation } from '@/hooks/useWallet';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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

vi.mock('@/hooks/useCreators', () => ({
	CREATOR_DETAIL_REFRESH_INTERVAL_MS: 30_000,
	useCreatorDetail: vi.fn(),
	useSetCoCreator: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
	usePriceHistory: vi.fn(() => ({ data: [], isLoading: false })),
}));

vi.mock('@/hooks/useWallet', async importOriginal => {
	const actual = await importOriginal<typeof import('@/hooks/useWallet')>();
	return {
		...actual,
		useTradeMutation: vi.fn(),
	};
});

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

vi.mock('@/utils/toast.util', () => ({
	default: {
		message: vi.fn(),
		success: vi.fn(),
		error: vi.fn(),
		loading: vi.fn(),
		transactionSuccess: vi.fn(),
	},
}));

const mockShowToast = vi.mocked(showToast);

const createTestQueryClient = () =>
	new QueryClient({
		defaultOptions: {
			queries: {
				retry: false,
			},
		},
	});

describe('CreatorDetailPage Buy Key Flow with slippage protection (#919)', () => {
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
		window.localStorage.clear();
		vi.mocked(creatorKeysContractService.tradeKeys).mockResolvedValue({ success: true, txHash: 'tx-123', hash: 'tx-123' });
		vi.mocked(useTradeMutation).mockReturnValue({
			mutateAsync: vi.fn().mockResolvedValue({ txHash: 'tx-123' }),
			isPending: false,
		} as unknown as ReturnType<typeof useTradeMutation>);
		vi.mocked(useCreatorDetail).mockReturnValue({
			data: mockCreator,
			isLoading: false,
			error: null,
			isFetching: false,
			refetch: vi.fn(),
		} as unknown as ReturnType<typeof useCreatorDetail>);
	});

	it('opens buy key dialog with slippage protection controls when clicking Buy Key', async () => {
		render(
			<QueryClientProvider client={createTestQueryClient()}>
				<MemoryRouter initialEntries={['/creators/creator-1']}>
					<Routes>
						<Route path="/creators/:id" element={<CreatorDetailPage />} />
					</Routes>
				</MemoryRouter>
			</QueryClientProvider>
		);

		const buyButton = await screen.findByTestId('key-detail-buy-button');
		expect(buyButton).toBeInTheDocument();
		expect(buyButton).toHaveTextContent('Buy Key');

		// Click Buy Key button
		fireEvent.click(buyButton);

		// Trade dialog should be open
		const amountInput = await screen.findByTestId('trade-dialog-amount');
		expect(amountInput).toBeInTheDocument();

		// MAX button should be present
		expect(screen.getByTestId('trade-dialog-max-button')).toBeInTheDocument();

		// Slippage selector should be present with 0.5%, 1%, 2% presets
		expect(screen.getByTestId('slippage-preset-0.5')).toBeInTheDocument();
		expect(screen.getByTestId('slippage-preset-1')).toBeInTheDocument();
		expect(screen.getByTestId('slippage-preset-2')).toBeInTheDocument();
	}, 15000);

	it('proceeds through confirmation modal showing max_price bound and submits with toast feedback', async () => {
		render(
			<QueryClientProvider client={createTestQueryClient()}>
				<MemoryRouter initialEntries={['/creators/creator-1']}>
					<Routes>
						<Route path="/creators/:id" element={<CreatorDetailPage />} />
					</Routes>
				</MemoryRouter>
			</QueryClientProvider>
		);

		const buyButton = await screen.findByTestId('key-detail-buy-button');
		fireEvent.click(buyButton);

		const amountInput = await screen.findByTestId('trade-dialog-amount');
		fireEvent.change(amountInput, { target: { value: '2' } });
		await screen.findByTestId('buy-fee-breakdown', {}, { timeout: 5000 });

		// Select 2% slippage so amount 2 stays within liquidity depth
		fireEvent.click(screen.getByTestId('slippage-preset-2'));
		if (screen.queryByTestId('price-impact-override-checkbox')) {
			fireEvent.click(screen.getByTestId('price-impact-override-checkbox'));
		}

		await waitFor(() => {
			expect(screen.getByTestId('trade-dialog-confirm')).not.toBeDisabled();
		});

		// Confirm in dialog (with requireConfirmation=true, this opens confirmation modal)
		fireEvent.click(screen.getByTestId('trade-dialog-confirm'));

		// Confirmation modal should be visible
		expect(
			await screen.findByTestId('trade-confirmation-modal')
		).toBeInTheDocument();
		expect(screen.getByTestId('confirmation-modal-amount')).toHaveTextContent(
			'2 keys'
		);
				expect(screen.getByTestId('confirmation-modal-slippage')
		).toHaveTextContent('2%');
		expect(
			screen.getByTestId('confirmation-modal-max-price')
		).toBeInTheDocument();

		// Submit from confirmation modal
		fireEvent.click(screen.getByTestId('confirmation-modal-confirm'));

		// Toast feedback
		expect(mockShowToast.loading).toHaveBeenCalledWith(
			'Submitting buy for 2 keys...'
		);

		await waitFor(() => {
			expect(mockShowToast.transactionSuccess).toHaveBeenCalledWith(
				'Trade confirmed',
				'Bought 2 keys from Alex Rivers'
			);
		});
	}, 15000);

	it('displays holding cap indicator and enforces cap on CreatorDetailPage buy flow (#1015)', async () => {
		vi.mocked(useCreatorDetail).mockReturnValue({
			data: {
				...mockCreator,
				holdingCap: 10,
			},
			isLoading: false,
			error: null,
			isFetching: false,
			refetch: vi.fn(),
		} as unknown as ReturnType<typeof useCreatorDetail>);

		render(
			<QueryClientProvider client={createTestQueryClient()}>
				<MemoryRouter initialEntries={['/creators/creator-1']}>
					<Routes>
						<Route path="/creators/:id" element={<CreatorDetailPage />} />
					</Routes>
				</MemoryRouter>
			</QueryClientProvider>
		);

		const buyButton = await screen.findByTestId('key-detail-buy-button');
		fireEvent.click(buyButton);

		// Holding cap indicator should be displayed
		const indicator = await screen.findByTestId('holding-cap-indicator');
		expect(indicator).toBeInTheDocument();
		expect(screen.getByTestId('holding-cap-ratio')).toHaveTextContent('0 / 10 keys');

		// Typing quantity exceeding cap
		const amountInput = screen.getByTestId('trade-dialog-amount');
		fireEvent.change(amountInput, { target: { value: '15' } });

		expect(screen.getByTestId('holding-cap-warning')).toBeInTheDocument();
		const confirmButton = screen.getByTestId('trade-dialog-confirm');
		expect(confirmButton).toBeDisabled();
		expect(confirmButton).toHaveTextContent('Holding Cap Exceeded');
	}, 15000);
});
