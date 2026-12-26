import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router';
import CreatorDetailPage from '@/pages/CreatorDetailPage';
import { courseService } from '@/services/course.service';
import { queryKeys } from '@/lib/queryKeys';
import { useProfileStore } from '@/hooks/useProfileStore';
import type { HeldKeyPosition } from '@/utils/portfolioValue.utils';

vi.mock('@/services/course.service', () => ({
	courseService: {
		getCourse: vi.fn(),
		getHoldersPage: vi.fn(),
		getKeyBuyback: vi.fn(),
		getDynamicFeeRate: vi.fn().mockResolvedValue({}),
	},
}));

vi.mock('wagmi', () => ({
	useAccount: () => ({ address: undefined, isConnected: false }),
	useConnect: () => ({
		connect: vi.fn(),
		connectAsync: vi.fn(),
		connectors: [],
		isPending: false,
		error: null,
	}),
	useDisconnect: () => ({ disconnect: vi.fn() }),
	useChainId: () => 0,
}));

const mockGetCourse = vi.mocked(courseService.getCourse);
const mockGetHoldersPage = vi.mocked(courseService.getHoldersPage);
const mockGetKeyBuyback = vi.mocked(courseService.getKeyBuyback);

describe('CreatorDetailPage - Key Deprecation & Buyback Flow Integration (#923)', () => {
	let queryClient: QueryClient;
	const userAddress = 'user_123456789';

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: { retry: false, staleTime: Infinity },
				mutations: { retry: false },
			},
		});

		mockGetCourse.mockReset();
		mockGetHoldersPage.mockReset();
		mockGetKeyBuyback.mockReset();

		mockGetHoldersPage.mockResolvedValue({
			holders: [],
			nextCursor: null,
		});

		useProfileStore.setState({
			profile: {
				...useProfileStore.getState().profile!,
				id: userAddress,
			},
		});
	});

	afterEach(() => {
		vi.clearAllMocks();
	});

	it('does NOT render deprecation banner when creator key is not deprecated', async () => {
		mockGetCourse.mockResolvedValue({
			id: 'active-creator-1',
			title: 'Active Creator',
			description: 'Still producing content and active on marketplace',
			price: 0.1,
			priceStroops: 1_000_000,
			creatorShareSupply: 100,
			instructorId: 'active1',
			category: 'Design',
			level: 'BEGINNER',
			deprecated: false,
		});

		render(
			<QueryClientProvider client={queryClient}>
				<MemoryRouter initialEntries={['/creators/active-creator-1']}>
					<Routes>
						<Route path="/creators/:id" element={<CreatorDetailPage />} />
					</Routes>
				</MemoryRouter>
			</QueryClientProvider>
		);

		expect(
			await screen.findByText('Active Creator Profile')
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('key-deprecation-banner')
		).not.toBeInTheDocument();
	}, 20_000);

	it('shows retirement status, holder notice, and prefilled market sell flow', async () => {
		const user = userEvent.setup();
		const creatorId = 'retiring-creator-1246';
		const noticeStartedAt = new Date(Date.now() - 3_600_000).toISOString();
		const noticeExpiresAt = new Date(Date.now() + 3_600_000).toISOString();

		mockGetCourse.mockResolvedValue({
			id: creatorId,
			title: 'Retiring Creator',
			description: 'Creator key in its notice period',
			price: 0.25,
			priceStroops: 2_500_000,
			creatorShareSupply: 150,
			instructorId: 'retiring-creator',
			category: 'Art',
			level: 'ADVANCED',
			isRetiring: true,
			retirementBuybackPriceStroops: 1_500_000,
			retirementNoticeStartedAt: noticeStartedAt,
			retirementNoticeExpiresAt: noticeExpiresAt,
		});
		queryClient.setQueryData<HeldKeyPosition[]>(
			queryKeys.wallet.holdings(userAddress),
			[
				{
					creatorId,
					quantity: 4,
					priceStroops: 2_500_000,
					price: 0.25,
				},
			]
		);

		render(
			<QueryClientProvider client={queryClient}>
				<MemoryRouter initialEntries={[`/creators/${creatorId}`]}>
					<Routes>
						<Route path="/creators/:id" element={<CreatorDetailPage />} />
					</Routes>
				</MemoryRouter>
			</QueryClientProvider>
		);

		expect(
			await screen.findByTestId('exit-notice-banner')
		).toBeInTheDocument();
		expect(screen.getByTestId('exit-notice-buyback-price')).toHaveTextContent(
			'0.15 XLM'
		);
		expect(screen.getByTestId('exit-notice-progress')).toHaveAttribute(
			'aria-valuenow',
			'50'
		);
		expect(
			screen.getByTestId('retirement-holder-notification')
		).toBeInTheDocument();

		fireEvent.change(screen.getByTestId('retirement-sell-quantity'), {
			target: { value: '2' },
		});
		await user.click(screen.getByTestId('retirement-review-sell-button'));
		expect(await screen.findByTestId('trade-dialog-amount')).toHaveValue('2');
	}, 20_000);

	it('renders deprecation banner and executes complete holder buyback flow with settlement confirmation and position clearing', async () => {
		const user = userEvent.setup();
		const creatorId = 'deprecated-creator-923';

		mockGetCourse.mockResolvedValue({
			id: creatorId,
			title: 'Elena Rostova',
			description: 'Retired pioneer of digital generative art',
			price: 0.25,
			priceStroops: 2_500_000,
			creatorShareSupply: 150,
			instructorId: 'erostova',
			category: 'Art',
			level: 'ADVANCED',
			deprecated: true,
			deprecationReason:
				'Creator transitioned off-platform; simulated exit enabled.',
		});

		mockGetKeyBuyback.mockResolvedValue({
			keyId: creatorId,
			deprecated: true,
			buybackPriceStroops: 2_500_000,
			expiryDate: new Date(Date.now() + 3_600_000).toISOString(),
			terms: 'Simulated floor-price exit at 0.25 XLM per key.',
			isActive: true,
		});

		// Seed wallet holdings with 4 keys held
		const initialHoldings: HeldKeyPosition[] = [
			{
				creatorId,
				quantity: 4,
				priceStroops: 2_500_000,
				price: 0.25,
			},
		];
		queryClient.setQueryData(
			queryKeys.wallet.holdings(userAddress),
			initialHoldings
		);

		render(
			<QueryClientProvider client={queryClient}>
				<MemoryRouter initialEntries={[`/creators/${creatorId}`]}>
					<Routes>
						<Route path="/creators/:id" element={<CreatorDetailPage />} />
					</Routes>
				</MemoryRouter>
			</QueryClientProvider>
		);

		// 1. Verify deprecation banner renders with fetched contract buyback price and expiry
		await waitFor(
			() => {
				expect(
					screen.getByTestId('key-deprecation-banner')
				).toBeInTheDocument();
			},
			{ timeout: 10_000 }
		);
		expect(screen.getByText('Key Deprecated')).toBeInTheDocument();
		expect(
			screen.getByText(
				'Creator transitioned off-platform; simulated exit enabled.'
			)
		).toBeInTheDocument();

		expect(await screen.findByTestId('buyback-price')).toHaveTextContent(
			'0.25 XLM'
		);
		expect(screen.getByTestId('buyback-expiry')).toBeInTheDocument();

		// 2. Verify Exit Now button shows keys held
		const initiateButton = screen.getByTestId('initiate-buyback-button');
		expect(initiateButton).toBeEnabled();
		expect(screen.getByText(/Holding 4 keys/i)).toBeInTheDocument();

		// 3. Click Exit Now to open confirmation modal
		await user.click(initiateButton);

		await waitFor(
			() => {
				expect(screen.getByTestId('key-buyback-modal')).toBeInTheDocument();
			},
			{ timeout: 10_000 }
		);
		expect(screen.getByText('Confirm Key Buyback')).toBeInTheDocument();
		expect(screen.getByTestId('buyback-terms')).toHaveTextContent(
			'Real contract buyback execution is not currently supported'
		);
		// Simulated proceeds for 4 keys @ 0.25 XLM = 1.00 XLM
		expect(screen.getByTestId('buyback-total-proceeds')).toHaveTextContent(
			'1.00 XLM'
		);

		// 4. Confirm the simulated demo exit
		const confirmButton = screen.getByTestId('confirm-buyback-button');
		await user.click(confirmButton);

		// 5. Verify post-exit simulated confirmation state
		expect(
			await screen.findByTestId('buyback-settlement-confirmed')
		).toHaveTextContent('Simulated Exit Complete');
		const receipt = screen.getByTestId('buyback-settlement-receipt');
		expect(receipt).toBeInTheDocument();
		expect(receipt).toHaveTextContent('1.00 XLM');
		expect(receipt).toHaveTextContent(
			'Simulated exit applied locally. 0 keys remaining in this demo portfolio view.'
		);

		// 6. Close the modal
		const doneButton = screen.getByTestId('buyback-done-button');
		await user.click(doneButton);

		// 7. Verify modal closed, holdings cleared in React Query cache
		await waitFor(() => {
			expect(
				screen.queryByTestId('key-buyback-modal')
			).not.toBeInTheDocument();
		});

		const currentHoldings = queryClient.getQueryData<HeldKeyPosition[]>(
			queryKeys.wallet.holdings(userAddress)
		);
		expect(currentHoldings).toEqual([]);

		// 8. Verify Banner updates to show simulated position cleared
		expect(
			screen.getByText(
				/Simulated exit recorded! Exited 4 keys for 1.00 XLM in demo mode/i
			)
		).toBeInTheDocument();
		expect(screen.getByTestId('initiate-buyback-button')).toBeDisabled();
		expect(screen.getByTestId('initiate-buyback-button')).toHaveTextContent(
			'No Keys Held'
		);
	}, 20_000);

	it('updates holdings cache on a partial simulated exit and keeps remaining keys', async () => {
		const user = userEvent.setup();
		const creatorId = 'deprecated-creator-partial';

		mockGetCourse.mockResolvedValue({
			id: creatorId,
			title: 'Elena Rostova',
			description: 'Retired pioneer of digital generative art',
			price: 0.25,
			priceStroops: 2_500_000,
			creatorShareSupply: 150,
			instructorId: 'erostova',
			category: 'Art',
			level: 'ADVANCED',
			deprecated: true,
		});
		mockGetKeyBuyback.mockResolvedValue({
			keyId: creatorId,
			deprecated: true,
			buybackPriceStroops: 2_500_000,
			expiryDate: new Date(Date.now() + 3_600_000).toISOString(),
			terms: 'Simulated floor-price exit at 0.25 XLM per key.',
			isActive: true,
		});

		queryClient.setQueryData<HeldKeyPosition[]>(
			queryKeys.wallet.holdings(userAddress),
			[
				{
					creatorId,
					quantity: 4,
					priceStroops: 2_500_000,
					price: 0.25,
				},
			]
		);

		render(
			<QueryClientProvider client={queryClient}>
				<MemoryRouter initialEntries={[`/creators/${creatorId}`]}>
					<Routes>
						<Route path="/creators/:id" element={<CreatorDetailPage />} />
					</Routes>
				</MemoryRouter>
			</QueryClientProvider>
		);

		await waitFor(
			() => {
				expect(
					screen.getByTestId('initiate-buyback-button')
				).toBeInTheDocument();
			},
			{ timeout: 10_000 }
		);
		await user.click(screen.getByTestId('initiate-buyback-button'));
		await waitFor(
			() => {
				expect(screen.getByTestId('key-buyback-modal')).toBeInTheDocument();
			},
			{ timeout: 10_000 }
		);
		await user.clear(screen.getByTestId('buyback-quantity-input'));
		await user.type(screen.getByTestId('buyback-quantity-input'), '2');
		expect(screen.getByTestId('buyback-total-proceeds')).toHaveTextContent(
			'0.50 XLM'
		);

		await user.click(screen.getByTestId('confirm-buyback-button'));
		expect(
			await screen.findByTestId('buyback-settlement-confirmed')
		).toBeInTheDocument();

		await user.click(screen.getByTestId('buyback-done-button'));
		await waitFor(() => {
			expect(
				screen.queryByTestId('key-buyback-modal')
			).not.toBeInTheDocument();
		});

		expect(
			queryClient.getQueryData<HeldKeyPosition[]>(
				queryKeys.wallet.holdings(userAddress)
			)
		).toEqual([
			{
				creatorId,
				quantity: 2,
				priceStroops: 2_500_000,
				price: 0.25,
			},
		]);
	}, 20_000);
});
