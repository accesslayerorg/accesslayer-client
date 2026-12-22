/**
 * Tests for DiscoveryFeed (#1684)
 *
 * Coverage: loading skeleton, empty sections, populated cards,
 * "Updating" refresh badge, section headings, and "View all" links.
 * Network is mocked at the module boundary via useDiscoveryFeed.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router';
import DiscoveryFeed from '@/components/home/DiscoveryFeed';
import * as useKeyDiscoveryModule from '@/hooks/useKeyDiscovery';

// Cut the chain to course.service.ts (which has an upstream SWC parse issue).
vi.mock('@/hooks/useKeyDiscovery', () => ({
	useDiscoveryFeed: vi.fn(),
}));

// Stub DemoDataBanner — it uses context we don't want to set up here.
vi.mock('@/components/common/DemoDataBanner', () => ({
	default: () => null,
}));

// Stub CreatorCard to avoid its full dependency tree.
vi.mock('@/components/common/CreatorCard', async () => {
	const React = await import('react');
	return {
		default: ({ creator }: { creator: { id: string; title: string } }) =>
			React.createElement('article', { 'aria-label': creator.title }, creator.title),
	};
});

vi.stubGlobal(
	'IntersectionObserver',
	class {
		observe = vi.fn();
		unobserve = vi.fn();
		disconnect = vi.fn();
		constructor(public cb: IntersectionObserverCallback) {}
	}
);

type FeedResult = ReturnType<typeof useKeyDiscoveryModule.useDiscoveryFeed>;

function mockFeed(overrides: Partial<FeedResult>) {
	vi.spyOn(useKeyDiscoveryModule, 'useDiscoveryFeed').mockReturnValue({
		trendingKeys: [],
		newLaunches: [],
		graduatingSoon: [],
		isLoading: false,
		isRefreshing: false,
		error: null,
		...overrides,
	});
}

function makeCourse(id: string, partial: Record<string, unknown> = {}) {
	return {
		id,
		title: `Creator ${id}`,
		description: 'Test creator',
		price: 0.1,
		priceStroops: 1_000_000,
		instructorId: `instructor-${id}`,
		category: 'Art',
		level: 'BEGINNER',
		isVerified: false,
		creatorShareSupply: 100,
		volume24h: 0,
		...partial,
	};
}

describe('DiscoveryFeed (#1684)', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it('renders loading skeletons while data is fetching', () => {
		mockFeed({ isLoading: true });
		const { container } = render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		// Loading pulse placeholders (animate-pulse divs).
		const skeletons = container.querySelectorAll('.animate-pulse');
		expect(skeletons.length).toBeGreaterThan(0);
	});

	it('renders all three section headings', () => {
		mockFeed({});
		render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		expect(screen.getByText('Trending')).toBeInTheDocument();
		expect(screen.getByText('New Launches')).toBeInTheDocument();
		expect(screen.getByText('Graduating Soon')).toBeInTheDocument();
	});

	it('shows an empty-section message when a section has no creators', () => {
		mockFeed({ trendingKeys: [], newLaunches: [], graduatingSoon: [] });
		render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		const empties = screen.getAllByText('No keys available in this section yet.');
		expect(empties.length).toBeGreaterThanOrEqual(1);
	});

	it('renders a card for each trending creator', () => {
		mockFeed({ trendingKeys: [makeCourse('t1'), makeCourse('t2')] });
		render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		expect(screen.getByRole('article', { name: 'Creator t1' })).toBeInTheDocument();
		expect(screen.getByRole('article', { name: 'Creator t2' })).toBeInTheDocument();
	});

	it('renders a card for each new-launch creator', () => {
		mockFeed({ newLaunches: [makeCourse('nl1'), makeCourse('nl2')] });
		render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		expect(screen.getByRole('article', { name: 'Creator nl1' })).toBeInTheDocument();
		expect(screen.getByRole('article', { name: 'Creator nl2' })).toBeInTheDocument();
	});

	it('renders a card for each graduating-soon creator', () => {
		mockFeed({ graduatingSoon: [makeCourse('gs1', { creatorShareSupply: 950 })] });
		render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		expect(screen.getByRole('article', { name: 'Creator gs1' })).toBeInTheDocument();
	});

	it('shows graduation progress lines for each graduating-soon entry', () => {
		mockFeed({
			graduatingSoon: [
				makeCourse('gs2', { creatorShareSupply: 950, title: 'Near Grad Creator' }),
			],
		});
		render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		// The percentage-to-graduation text should appear below the section.
		expect(screen.getByText(/5\.0% to graduation/i)).toBeInTheDocument();
	});

	it('shows the "Updating" badge while isRefreshing is true', () => {
		mockFeed({ isRefreshing: true });
		render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		expect(screen.getByText('Updating')).toBeInTheDocument();
	});

	it('hides the "Updating" badge when isRefreshing is false', () => {
		mockFeed({ isRefreshing: false });
		render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		expect(screen.queryByText('Updating')).not.toBeInTheDocument();
	});

	it('each section has a "View all" link to the marketplace', () => {
		mockFeed({});
		render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		const viewAllLinks = screen.getAllByRole('link', { name: /view all/i });
		expect(viewAllLinks.length).toBeGreaterThanOrEqual(3);
		viewAllLinks.forEach(link => {
			expect(link.getAttribute('href')).toMatch(/^\/marketplace/);
		});
	});

	it('renders the top-level section heading "Key Discovery"', () => {
		mockFeed({});
		render(
			<MemoryRouter>
				<DiscoveryFeed />
			</MemoryRouter>
		);
		expect(screen.getByText('Key Discovery')).toBeInTheDocument();
	});
});
