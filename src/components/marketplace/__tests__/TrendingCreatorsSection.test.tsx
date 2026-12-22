import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TrendingCreatorsSection from '@/components/marketplace/TrendingCreatorsSection';
import {
	useTrendingCreators,
	type UseTrendingCreatorsResult,
} from '@/hooks/useTrendingCreators';
import type { LeaderboardEntry } from '@/services/leaderboard.service';
import { renderWithProviders } from '@/test';

vi.mock('@/hooks/useTrendingCreators', () => ({
	useTrendingCreators: vi.fn(),
}));

const mockUseTrendingCreators = vi.mocked(useTrendingCreators);

function makeCreator(
	overrides: Partial<LeaderboardEntry> = {}
): LeaderboardEntry {
	return {
		rank: 1,
		id: 'creator-1',
		title: 'Ada Lovelace',
		price: 10,
		volume24h: 15_300,
		volume7d: 50_000,
		change24h: 8.2,
		totalVolume: 15_300,
		...overrides,
	};
}

function mockTrending(
	overrides: Partial<UseTrendingCreatorsResult> = {}
): void {
	mockUseTrendingCreators.mockReturnValue({
		creators: [],
		isLoading: false,
		isError: false,
		error: null,
		...overrides,
	});
}

describe('TrendingCreatorsSection (#1682)', () => {
	beforeEach(() => {
		mockUseTrendingCreators.mockReset();
	});

	afterEach(cleanup);

	it('shows skeleton rows while trending creators load', () => {
		mockTrending({ isLoading: true });
		renderWithProviders(<TrendingCreatorsSection />);

		const status = screen.getByRole('status', {
			name: 'Loading trending creators',
		});
		expect(status).toHaveTextContent('Loading trending creators');
		expect(screen.getByText('Trending now')).toBeInTheDocument();
		expect(
			screen.getByRole('heading', { name: '24-hour momentum' })
		).toBeInTheDocument();
		expect(screen.queryAllByRole('link')).toHaveLength(0);
	});

	it('renders nothing when there are no trending creators', () => {
		mockTrending({ creators: [] });
		const { container } = renderWithProviders(<TrendingCreatorsSection />);

		expect(container).toBeEmptyDOMElement();
	});

	it('renders nothing when creators are missing or the request failed', () => {
		mockTrending({
			creators: undefined as unknown as LeaderboardEntry[],
		});
		const { container, unmount } = renderWithProviders(
			<TrendingCreatorsSection />
		);
		expect(container).toBeEmptyDOMElement();
		unmount();

		mockTrending({
			creators: [],
			isError: true,
			error: new Error('Request failed'),
		});
		const failed = renderWithProviders(<TrendingCreatorsSection />);
		expect(failed.container).toBeEmptyDOMElement();
	});

	it('renders ranked rows with normalized names, volume and change badges', () => {
		mockTrending({
			creators: [
				makeCreator({ id: 'ada', title: '  Ada   Lovelace  ' }),
				makeCreator({
					id: 'grace',
					title: 'Grace Hopper',
					volume24h: 600,
					totalVolume: 600,
					change24h: -2.5,
				}),
				makeCreator({
					id: 'alan',
					title: '   ',
					volume24h: 0,
					totalVolume: 0,
					change24h: 0,
				}),
			],
		});
		renderWithProviders(<TrendingCreatorsSection />);

		const links = screen.getAllByRole('link');
		expect(links).toHaveLength(3);

		expect(links[0]).toHaveAttribute('href', '/creator/ada');
		expect(within(links[0]).getByText('#1')).toBeInTheDocument();
		expect(within(links[0]).getByText('Ada Lovelace')).toBeInTheDocument();
		expect(within(links[0]).getByText('15.3K XLM')).toBeInTheDocument();
		expect(within(links[0]).getByText('+8.2%')).toBeInTheDocument();

		expect(links[1]).toHaveAttribute('href', '/creator/grace');
		expect(within(links[1]).getByText('#2')).toBeInTheDocument();
		expect(within(links[1]).getByText('600 XLM')).toBeInTheDocument();
		expect(within(links[1]).getByText('-2.5%')).toBeInTheDocument();

		expect(links[2]).toHaveAttribute('href', '/creator/alan');
		expect(within(links[2]).getByText('#3')).toBeInTheDocument();
		expect(within(links[2]).getByText('Unnamed creator')).toBeInTheDocument();
		expect(within(links[2]).getByText('0 XLM')).toBeInTheDocument();
		expect(within(links[2]).getByText('0%')).toBeInTheDocument();
	});

	it('shows a thumbnail when present and initials otherwise', () => {
		mockTrending({
			creators: [
				makeCreator({
					id: 'ada',
					title: 'Ada Lovelace',
					thumbnail: 'https://cdn.example.com/ada.png',
				}),
				makeCreator({
					id: 'grace',
					title: 'Grace Hopper',
					thumbnail: undefined,
				}),
			],
		});
		renderWithProviders(<TrendingCreatorsSection />);

		const links = screen.getAllByRole('link');
		const withImage = within(links[0]).getByRole('img', {
			name: 'Ada Lovelace avatar',
		});
		expect(withImage.tagName).toBe('IMG');
		expect(withImage).toHaveAttribute(
			'src',
			expect.stringContaining('ada.png')
		);

		const withInitials = within(links[1]).getByRole('img', {
			name: 'Grace Hopper avatar',
		});
		expect(withInitials.tagName).toBe('DIV');
		expect(withInitials).toHaveTextContent('GH');
	});
});
