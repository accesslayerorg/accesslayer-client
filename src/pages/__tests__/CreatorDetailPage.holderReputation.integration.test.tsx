import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAccount } from 'wagmi';
import CreatorDetailPage from '@/pages/CreatorDetailPage';
import { useCreatorDetail } from '@/hooks/useCreators';
import { useWalletHoldings } from '@/hooks/useWallet';
import { holderReputationService } from '@/services/holderReputation.service';

vi.mock('@/services/course.service', () => ({
	courseService: {
		getCourse: vi.fn(),
		getPriceHistory: vi.fn().mockResolvedValue([]),
		getHoldersPage: vi.fn().mockResolvedValue({ holders: [], nextCursor: null }),
		updateCourse: vi.fn(),
		getKeyCircuitBreakerStatus: vi.fn().mockResolvedValue({ status: 'active' }),
		resetKeyCircuitBreaker: vi.fn(),
	},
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

vi.mock('@/hooks/useWallet', async importOriginal => {
	const actual = await importOriginal<typeof import('@/hooks/useWallet')>();
	return {
		...actual,
		useWalletHoldings: vi.fn(),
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

vi.mock('@/services/holderReputation.service', () => ({
	holderReputationService: {
		getHolderReputation: vi.fn(),
		submitHolderRating: vi.fn(),
	},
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

const mockUseCreatorDetail = vi.mocked(useCreatorDetail);
const mockUseWalletHoldings = vi.mocked(useWalletHoldings);
const mockUseAccount = vi.mocked(useAccount);
const mockGetHolderReputation = vi.mocked(
	holderReputationService.getHolderReputation
);
const mockSubmitHolderRating = vi.mocked(
	holderReputationService.submitHolderRating
);

function renderKeyProfile() {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { retry: false },
			mutations: { retry: false },
		},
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

describe('CreatorDetailPage holder reputation integration (#1672)', () => {
	const wallet = 'GABCD1234567890ABCD1234567890ABCD1234567890ABCD12345678';

	beforeEach(() => {
		vi.clearAllMocks();
		mockUseCreatorDetail.mockReturnValue({
			data: {
				id: 'creator-1',
				title: 'Alex Rivers',
				description: 'Digital Artist & Illustrator',
				price: 0.1,
				priceStroops: 1_000_000,
				creatorShareSupply: 50,
				instructorId: 'arivers',
				category: 'Art',
				level: 'BEGINNER',
				isVerified: true,
			},
			isLoading: false,
			isError: false,
			error: null,
			dataUpdatedAt: Date.now(),
			refetch: vi.fn(),
		} as unknown as ReturnType<typeof useCreatorDetail>);

		mockUseAccount.mockReturnValue({
			address: wallet,
		} as ReturnType<typeof useAccount>);

		mockGetHolderReputation.mockResolvedValue({
			keyId: 'creator-1',
			weightedScore: 88,
			totalRatings: 2,
			history: [
				{ score: 76, timestamp: '2026-12-01T00:00:00Z', ratingId: 'r-1' },
				{ score: 88, timestamp: '2026-12-10T00:00:00Z', ratingId: 'r-2' },
			],
			recentRatings: [
				{
					id: 'r-2',
					walletAddress: 'GXYZ999988887777666655554444333322221111',
					score: 94,
					weight: 12,
					comment: 'Super transparent roadmap.',
					createdAt: new Date(Date.now() - 3600 * 1000).toISOString(),
				},
			],
		});
	});

	it('hides Submit Rating button on key profile when wallet holds zero keys', async () => {
		mockUseWalletHoldings.mockReturnValue({
			data: [],
		} as unknown as ReturnType<typeof useWalletHoldings>);

		renderKeyProfile();

		expect(
			await screen.findByTestId('holder-reputation-section')
		).toBeInTheDocument();
		expect(screen.getByTestId('holder-reputation-score')).toHaveTextContent(
			'88'
		);
		expect(
			screen.queryByTestId('submit-holder-rating-button')
		).not.toBeInTheDocument();
	});

	it('shows Submit Rating button for eligible holder and submits rating to API', async () => {
		const user = userEvent.setup();
		mockUseWalletHoldings.mockReturnValue({
			data: [{ creatorId: 'creator-1', quantity: 3 }],
		} as unknown as ReturnType<typeof useWalletHoldings>);
		mockSubmitHolderRating.mockResolvedValue({
			id: 'r-3',
			walletAddress: wallet,
			score: 95,
			weight: 3,
			comment: 'Reliable creator',
			createdAt: new Date().toISOString(),
		});

		renderKeyProfile();

		const submitBtn = await screen.findByTestId('submit-holder-rating-button');
		await user.click(submitBtn);

		fireEvent.change(screen.getByTestId('holder-rating-slider'), {
			target: { value: '95' },
		});
		await user.type(
			screen.getByTestId('holder-rating-comment'),
			'Reliable creator'
		);
		await user.click(screen.getByTestId('holder-rating-modal-submit'));

		await waitFor(() => {
			expect(mockSubmitHolderRating).toHaveBeenCalledWith({
				keyId: 'creator-1',
				walletAddress: wallet,
				score: 95,
				comment: 'Reliable creator',
			});
		});
	});
});
