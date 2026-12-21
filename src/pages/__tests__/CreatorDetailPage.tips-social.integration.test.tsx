// src/pages/__tests__/CreatorDetailPage.tips-social.integration.test.tsx
import type { ComponentProps, ReactNode } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router';
import CreatorDetailPage from '@/pages/CreatorDetailPage';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (err: unknown): boolean =>
			err !== null &&
			typeof err === 'object' &&
			(err as Record<string, unknown>).isAxiosError === true,
	},
}));

vi.mock('@/hooks/useTips', () => ({
	useTipsLeaderboard: () => ({ data: [], isLoading: false }),
	useRecentTips: () => ({ data: [], isLoading: false }),
	useSendTip: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/usePosts', () => ({
	usePosts: () => ({
		data: { pages: [] },
		fetchNextPage: vi.fn(),
		hasNextPage: false,
		isFetching: false,
	}),
}));

vi.mock('@/hooks/useWallet', () => ({
	useWalletHoldings: () => ({ data: [], isLoading: false }),
}));

vi.mock('wagmi', () => ({
	useAccount: () => ({ address: 'wallet-a' }),
}));

vi.mock('@/utils/toast.util', () => ({
	default: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('framer-motion', async () => {
	const React = await import('react');
	type MotionProps = ComponentProps<'div'> & {
		layout?: boolean;
		transition?: unknown;
	};

	return {
		AnimatePresence: ({ children }: { children: ReactNode }) =>
			React.createElement(React.Fragment, null, children),
		LayoutGroup: ({ children }: { children: ReactNode }) =>
			React.createElement(React.Fragment, null, children),
		motion: {
			div: ({ children, ...props }: MotionProps) => {
				const { layout, transition, ...divProps } = props;
				void layout;
				void transition;
				return React.createElement('div', divProps, children);
			},
			h1: ({ children, ...props }: ComponentProps<'h1'>) =>
				React.createElement('h1', props, children),
			button: ({ children, ...props }: ComponentProps<'button'>) =>
				React.createElement('button', props, children),
		},
	};
});

const creator = {
	id: 'creator-123',
	title: 'Alex Rivers',
	description: 'Digital Artist & Illustrator',
	price: 0.05,
	priceStroops: 500_000,
	creatorShareSupply: 120,
	instructorId: 'arivers',
	category: 'Art',
	level: 'BEGINNER',
	isVerified: true,
	thumbnail: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop',
	creatorFeeBps: 500,
	protocolFeeBps: 250,
};

function makeFreshQueryClient() {
	return new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
}

describe('CreatorDetailPage – Tips & Social Feed tabs', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = makeFreshQueryClient();
		mockGet.mockResolvedValue({
			data: { success: true, data: creator, message: 'ok' },
		});
	});

	function renderPage() {
		return render(
			<QueryClientProvider client={queryClient}>
				<MemoryRouter initialEntries={['/creators/creator-123']}>
					<Routes>
						<Route path="/creators/:id" element={<CreatorDetailPage />} />
					</Routes>
				</MemoryRouter>
			</QueryClientProvider>
		);
	}

	it('renders the Activity, Tips, and Social Feed tabs', async () => {
		renderPage();

		await screen.findByText('Alex Rivers Profile');

		expect(screen.getByRole('tab', { name: /Activity/i })).toBeInTheDocument();
		expect(screen.getByRole('tab', { name: /Tips/i })).toBeInTheDocument();
		expect(screen.getByRole('tab', { name: /Social Feed/i })).toBeInTheDocument();
	});

	it('renders the Tips tab content when selected', async () => {
		renderPage();
		await screen.findByText('Alex Rivers Profile');
		fireEvent.click(screen.getByRole('tab', { name: /Tips/i }));

		expect(screen.getByTestId('tips-tab')).toBeInTheDocument();
		expect(screen.getByTestId('send-tip-button')).toBeInTheDocument();
	});

	it('renders the Social Feed tab content when selected', async () => {
		renderPage();
		await screen.findByText('Alex Rivers Profile');
		fireEvent.click(screen.getByRole('tab', { name: /Social Feed/i }));

		expect(screen.getByTestId('social-feed-tab')).toBeInTheDocument();
		expect(screen.getByText('Alex Rivers — Social Feed')).toBeInTheDocument();
	});
});
