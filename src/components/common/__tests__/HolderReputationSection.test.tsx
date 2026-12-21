import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	HolderReputationSection,
	HolderReputationView,
} from '@/components/common/HolderReputationSection';
import { RatingHistorySparkline } from '@/components/common/RatingHistorySparkline';
import { holderReputationService } from '@/services/holderReputation.service';
import type { KeyHolderReputation } from '@/utils/holderReputation.utils';

vi.mock('@/services/holderReputation.service', () => ({
	holderReputationService: {
		getHolderReputation: vi.fn(),
		submitHolderRating: vi.fn(),
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		success: vi.fn(),
		error: vi.fn(),
	},
}));

const mockGetHolderReputation = vi.mocked(
	holderReputationService.getHolderReputation
);
const mockSubmitHolderRating = vi.mocked(
	holderReputationService.submitHolderRating
);

function createQueryClient() {
	return new QueryClient({
		defaultOptions: {
			queries: { retry: false },
			mutations: { retry: false },
		},
	});
}

function buildReputationFixture(
	overrides: Partial<KeyHolderReputation> = {}
): KeyHolderReputation {
	const now = Date.now();
	const twoHoursAgo = new Date(now - 2 * 60 * 60 * 1000).toISOString();
	const threeDaysAgo = new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString();

	return {
		keyId: 'key-123',
		weightedScore: 85,
		totalRatings: 2,
		history: [
			{ score: 70, timestamp: threeDaysAgo, ratingId: 'r-1' },
			{ score: 85, timestamp: twoHoursAgo, ratingId: 'r-2' },
		],
		recentRatings: [
			{
				id: 'r-2',
				walletAddress: 'GABC1111222233334444555566667777WXYZ',
				score: 90,
				weight: 25,
				comment: 'Consistently delivers great updates.',
				createdAt: twoHoursAgo,
			},
			{
				id: 'r-1',
				walletAddress: 'GDEF9999888877776666555544443333MNOP',
				score: 70,
				weight: 8.5,
				comment: null,
				createdAt: threeDaysAgo,
			},
		],
		...overrides,
	};
}

describe('HolderReputationSection (#1672)', () => {
	beforeEach(() => {
		mockGetHolderReputation.mockReset();
		mockSubmitHolderRating.mockReset();
	});

	afterEach(() => {
		vi.clearAllMocks();
	});

	it('displays accurate weighted score out of 100 and proportional 5-star visual', () => {
		const reputation = buildReputationFixture({ weightedScore: 85 });

		render(
			<HolderReputationView
				reputation={reputation}
				creatorName="Nova Labs"
				walletAddress="GABC1111222233334444555566667777WXYZ"
				keyBalance={5}
				onSubmitRating={vi.fn()}
			/>
		);

		expect(screen.getByTestId('holder-reputation-score')).toHaveTextContent(
			'85'
		);
		expect(screen.getByTestId('holder-reputation-score-card')).toHaveTextContent(
			'/ 100'
		);

		const stars = screen.getByTestId('holder-reputation-stars');
		// 85 / 100 = 4.25 stars -> [1, 1, 1, 1, 0.25]
		expect(stars).toHaveAttribute('data-star-rating', '4.25');
		expect(screen.getByTestId('holder-reputation-star-1')).toHaveAttribute(
			'data-fill',
			'1'
		);
		expect(screen.getByTestId('holder-reputation-star-4')).toHaveAttribute(
			'data-fill',
			'1'
		);
		expect(screen.getByTestId('holder-reputation-star-5')).toHaveAttribute(
			'data-fill',
			'0.25'
		);
	});

	it('renders rating history sparkline with accurate trend across last 20 submissions', () => {
		const submissions = Array.from({ length: 25 }, (_, index) => ({
			ratingId: `rating-${index + 1}`,
			score: 50 + index * 2, // rising trend; last 20 are index 5..24 -> scores 60..98
			timestamp: new Date(Date.UTC(2026, 10, index + 1, 12, 0, 0)).toISOString(),
		}));

		render(<RatingHistorySparkline history={submissions} />);

		const svg = screen.getByTestId('rating-history-sparkline');
		expect(svg).toHaveAttribute('data-point-count', '20');
		expect(svg).toHaveAttribute('data-trend', 'up');

		const renderedPoints = screen.getAllByTestId('rating-sparkline-point');
		expect(renderedPoints).toHaveLength(20);
		expect(renderedPoints[0]).toHaveAttribute('data-score', '60');
		expect(renderedPoints[19]).toHaveAttribute('data-score', '98');

		// Higher latest score must sit higher visually (smaller SVG y coordinate)
		const firstY = Number(renderedPoints[0].getAttribute('cy'));
		const lastY = Number(renderedPoints[19].getAttribute('cy'));
		expect(lastY).toBeLessThan(firstY);

		expect(
			screen.getByTestId('rating-history-trend-badge')
		).toHaveTextContent('+38 pts');
	});

	it('renders downward trend on sparkline when scores decline', () => {
		render(
			<RatingHistorySparkline
				history={[
					{ score: 90, timestamp: '2026-12-01T00:00:00Z' },
					{ score: 75, timestamp: '2026-12-02T00:00:00Z' },
					{ score: 62, timestamp: '2026-12-03T00:00:00Z' },
				]}
			/>
		);

		const svg = screen.getByTestId('rating-history-sparkline');
		expect(svg).toHaveAttribute('data-trend', 'down');
		expect(
			screen.getByTestId('rating-history-trend-badge')
		).toHaveTextContent('-28 pts');

		const points = screen.getAllByTestId('rating-sparkline-point');
		expect(Number(points[2].getAttribute('cy'))).toBeGreaterThan(
			Number(points[0].getAttribute('cy'))
		);
	});

	it('renders recent ratings list with wallet avatar, score, weight, and time ago', () => {
		const reputation = buildReputationFixture();

		render(
			<HolderReputationView
				reputation={reputation}
				walletAddress="GABC1111222233334444555566667777WXYZ"
				keyBalance={2}
				onSubmitRating={vi.fn()}
			/>
		);

		const items = screen.getAllByTestId('recent-rating-item');
		expect(items).toHaveLength(2);

		const first = items[0];
		expect(within(first).getByTestId('recent-rating-avatar')).toBeInTheDocument();
		expect(within(first).getByTestId('recent-rating-wallet')).toHaveTextContent(
			'GABC...WXYZ'
		);
		expect(within(first).getByTestId('recent-rating-score')).toHaveTextContent(
			'90 / 100'
		);
		expect(within(first).getByTestId('recent-rating-weight')).toHaveTextContent(
			'Weight: 25'
		);
		const firstTime = within(first).getByTestId('recent-rating-time');
		expect(firstTime).toHaveAttribute(
			'datetime',
			reputation.recentRatings[0].createdAt
		);
		expect(firstTime).toHaveTextContent('2 hr ago');
		expect(within(first).getByTestId('recent-rating-comment')).toHaveTextContent(
			'Consistently delivers great updates.'
		);

		const second = items[1];
		expect(within(second).getByTestId('recent-rating-weight')).toHaveTextContent(
			'Weight: 8.5'
		);
		expect(within(second).getByTestId('recent-rating-time')).toHaveTextContent(
			'3 days ago'
		);
	});

	it('hides Submit Rating button when wallet has zero key balance or is disconnected', () => {
		const reputation = buildReputationFixture();

		const { rerender } = render(
			<HolderReputationView
				reputation={reputation}
				walletAddress="GZERO0000111122223333444455556666ZERO"
				keyBalance={0}
				onSubmitRating={vi.fn()}
			/>
		);

		expect(
			screen.queryByTestId('submit-holder-rating-button')
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: /submit rating/i })
		).not.toBeInTheDocument();

		rerender(
			<HolderReputationView
				reputation={reputation}
				walletAddress={undefined}
				keyBalance={10}
				onSubmitRating={vi.fn()}
			/>
		);

		expect(
			screen.queryByTestId('submit-holder-rating-button')
		).not.toBeInTheDocument();

		rerender(
			<HolderReputationView
				reputation={reputation}
				walletAddress="GHOLDER00112233445566778899AABBCCDDEE"
				keyBalance={1}
				onSubmitRating={vi.fn()}
			/>
		);

		expect(
			screen.getByTestId('submit-holder-rating-button')
		).toBeInTheDocument();
	});

	it('opens rating modal and sends selected score, wallet, and optional comment to API', async () => {
		const user = userEvent.setup();
		const wallet = 'GHOLDER9999888877776666555544443333AA';
		const reputation = buildReputationFixture();

		mockGetHolderReputation.mockResolvedValue(reputation);
		mockSubmitHolderRating.mockResolvedValue({
			id: 'r-new',
			walletAddress: wallet,
			score: 92,
			weight: 4,
			comment: 'Strong reliability over time',
			createdAt: new Date().toISOString(),
		});

		const queryClient = createQueryClient();
		render(
			<QueryClientProvider client={queryClient}>
				<HolderReputationSection
					keyId="key-123"
					creatorName="Nova Labs"
					walletAddress={wallet}
					keyBalance={4}
				/>
			</QueryClientProvider>
		);

		const openButton = await screen.findByTestId('submit-holder-rating-button');
		await user.click(openButton);

		expect(screen.getByTestId('holder-rating-modal')).toBeInTheDocument();

		const slider = screen.getByTestId('holder-rating-slider');
		expect(slider).toHaveAttribute('min', '0');
		expect(slider).toHaveAttribute('max', '100');

		fireEvent.change(slider, { target: { value: '92' } });
		expect(screen.getByTestId('holder-rating-modal-score')).toHaveTextContent(
			'92'
		);

		const commentInput = screen.getByTestId('holder-rating-comment');
		await user.type(commentInput, 'Strong reliability over time');

		await user.click(screen.getByTestId('holder-rating-modal-submit'));

		await waitFor(() => {
			expect(mockSubmitHolderRating).toHaveBeenCalledWith({
				keyId: 'key-123',
				walletAddress: wallet,
				score: 92,
				comment: 'Strong reliability over time',
			});
		});

		await waitFor(() => {
			expect(
				screen.queryByTestId('holder-rating-modal')
			).not.toBeInTheDocument();
		});
	});
});
