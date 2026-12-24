import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CreatorDetailPage from '../CreatorDetailPage';
import { courseService, type Course } from '@/services/course.service';
import { creatorWhitelistService } from '@/services/creatorWhitelist.service';
import { useProfileStore, demoUser } from '@/hooks/useProfileStore';

const CREATOR_ID = 'creator-1';
const CREATOR_WALLET =
	'GCREATORWALLETADDRESS000000000000000000000000000000000000';
const WHITELISTED_WALLET =
	'GBZXN7PIRZGNMHGA72W2DISDGFICRHDEG644GQNDYAWXCVFD3FYMVWAC';
const NON_WHITELISTED_WALLET =
	'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ';

const mocks = vi.hoisted(() => ({
	useAccount: vi.fn(),
}));

vi.mock('wagmi', () => ({
	useAccount: mocks.useAccount,
	useConnect: () => ({
		connect: vi.fn(),
		connectors: [],
		isPending: false,
	}),
}));

vi.mock('@/services/course.service', () => ({
	courseService: {
		getCourse: vi.fn(),
		getHoldersPage: vi
			.fn()
			.mockResolvedValue({ holders: [], nextCursor: null }),
		getKeyTwap: vi.fn().mockResolvedValue({ priceStroops: 10_000_000 }),
		getKeyStats: vi.fn().mockResolvedValue({
			supply: 100,
			holderCount: 10,
			volume24h: 0,
			totalVolume: 0,
			twap1h: null,
			twap24h: null,
		}),
		getKeyUniqueTraders: vi.fn().mockResolvedValue({
			uniqueTraders: 15,
			uniqueTraders24hAgo: 10,
		}),
		getKeyConfig: vi.fn().mockResolvedValue({
			buyPriceStroops: 10_000_000,
			sellPriceStroops: 9_500_000,
			spreadStroops: 500_000,
			spreadBps: 500,
		}),
		getKeyOraclePrice: vi.fn().mockResolvedValue({
			priceStroops: 10_000_000,
			updatedAt: new Date().toISOString(),
			source: 'OracleFeed',
		}),
		getPerformanceBond: vi.fn().mockResolvedValue(null),
	},
}));

vi.mock('@/services/creatorWhitelist.service', () => ({
	creatorWhitelistService: {
		applyForWhitelistAccess: vi.fn().mockResolvedValue(undefined),
	},
}));

vi.mock('@/hooks/usePurchaseConfetti', () => ({
	usePurchaseConfetti: () => {},
}));

vi.mock('@/hooks/useDocumentTitle', () => ({
	useDocumentTitle: () => {},
}));

vi.mock('@/hooks/useNavigationTiming', () => ({
	useNavigationTiming: () => {},
}));

vi.mock('@/providers/themeContext', () => ({
	useTheme: () => ({ resolvedTheme: 'dark' }),
}));

vi.mock('@/hooks/useCreatorProfileStaleIndicator', () => ({
	useCreatorProfileStaleIndicator: () => ({
		shouldShowBadge: false,
		handleRefetch: vi.fn(),
	}),
}));

const mockGetCourse = vi.mocked(courseService.getCourse);
const mockApplyForWhitelistAccess = vi.mocked(
	creatorWhitelistService.applyForWhitelistAccess
);

function createCourse(overrides: Partial<Course> = {}): Course {
	return {
		id: CREATOR_ID,
		title: 'Alpha Creator',
		description: 'Exclusive key in early access',
		price: 10,
		priceStroops: 10_000_000,
		instructorId: CREATOR_WALLET,
		category: 'Tech',
		level: 'BEGINNER',
		creatorShareSupply: 100,
		isWhitelistEnabled: true,
		whitelist: [
			{
				walletAddress: WHITELISTED_WALLET,
				addedAt: '2026-09-27T12:00:00.000Z',
			},
		],
		...overrides,
	} as Course;
}

function renderDetailPage() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});

	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={[`/creator/${CREATOR_ID}`]}>
				<Routes>
					<Route path="/creator/:id" element={<CreatorDetailPage />} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>
	);
}

describe('CreatorDetailPage Whitelist Gate, Badge & Apply Flow (#1591)', () => {
	beforeEach(() => {
		window.localStorage.clear();
		mocks.useAccount.mockReturnValue({
			address: undefined,
			isConnected: false,
		});
		mockApplyForWhitelistAccess.mockReset();
		mockApplyForWhitelistAccess.mockResolvedValue(undefined);
		useProfileStore.setState({
			profile: { ...demoUser, id: NON_WHITELISTED_WALLET },
		});
	});

	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
		window.localStorage.clear();
	});

	it('shows the whitelist badge and gated card instead of the invest panel for non-whitelisted wallets', async () => {
		mockGetCourse.mockResolvedValue(createCourse());

		renderDetailPage();

		await waitFor(() => {
			expect(
				screen.getByTestId('whitelist-status-badge')
			).toBeInTheDocument();
		});

		expect(screen.getByTestId('whitelist-gated-card')).toBeInTheDocument();
		expect(
			screen.getByText(/early access for this key is restricted/i)
		).toBeInTheDocument();
		expect(
			screen.getByTestId('apply-for-access-button')
		).toBeInTheDocument();
		expect(screen.queryByTestId('invest-tab-buy')).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('key-detail-buy-button')
		).not.toBeInTheDocument();
	});

	it('shows the whitelist badge and gated card when no wallet is connected', async () => {
		useProfileStore.setState({ profile: null });
		mockGetCourse.mockResolvedValue(createCourse());

		renderDetailPage();

		await waitFor(() => {
			expect(
				screen.getByTestId('whitelist-status-badge')
			).toBeInTheDocument();
		});

		expect(screen.getByTestId('whitelist-gated-card')).toBeInTheDocument();
		expect(screen.queryByTestId('invest-tab-buy')).not.toBeInTheDocument();
	});

	it('keeps the normal invest panel for whitelisted wallets while showing the gated-key badge', async () => {
		useProfileStore.setState({
			profile: { ...demoUser, id: WHITELISTED_WALLET },
		});
		mockGetCourse.mockResolvedValue(createCourse());

		renderDetailPage();

		await waitFor(() => {
			expect(
				screen.getByTestId('whitelist-status-badge')
			).toBeInTheDocument();
		});

		expect(
			screen.queryByTestId('whitelist-gated-card')
		).not.toBeInTheDocument();
		expect(screen.getByTestId('invest-tab-buy')).toBeInTheDocument();

		const buyButton = screen.getByTestId('key-detail-buy-button');
		expect(buyButton).not.toBeDisabled();
		expect(buyButton).toHaveTextContent(/buy key/i);
	});

	it('keeps the normal invest panel for the key creator', async () => {
		useProfileStore.setState({
			profile: { ...demoUser, id: CREATOR_WALLET },
		});
		mockGetCourse.mockResolvedValue(createCourse());

		renderDetailPage();

		await waitFor(() => {
			expect(screen.getByTestId('creator-stat-cards')).toBeInTheDocument();
		});

		expect(
			screen.getByTestId('whitelist-status-badge')
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('whitelist-gated-card')
		).not.toBeInTheDocument();
		expect(screen.getByTestId('invest-tab-buy')).toBeInTheDocument();
	});

	it('hides the badge and gated card when whitelist gating is disabled', async () => {
		mockGetCourse.mockResolvedValue(
			createCourse({ isWhitelistEnabled: false, whitelistEnabled: false })
		);

		renderDetailPage();

		await waitFor(() => {
			expect(screen.getByTestId('creator-stat-cards')).toBeInTheDocument();
		});

		expect(
			screen.queryByTestId('whitelist-status-badge')
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('whitelist-gated-card')
		).not.toBeInTheDocument();

		const buyButton = screen.getByTestId('key-detail-buy-button');
		expect(buyButton).not.toBeDisabled();
	});

	it('supports the whitelist_enabled API field alias', async () => {
		mockGetCourse.mockResolvedValue(
			createCourse({
				isWhitelistEnabled: undefined,
				whitelistEnabled: undefined,
				whitelist_enabled: true,
			})
		);

		renderDetailPage();

		await waitFor(() => {
			expect(
				screen.getByTestId('whitelist-status-badge')
			).toBeInTheDocument();
		});
		expect(screen.getByTestId('whitelist-gated-card')).toBeInTheDocument();
	});

	it('opens the application modal with a prefilled wallet and closes it', async () => {
		mockGetCourse.mockResolvedValue(createCourse());

		renderDetailPage();

		fireEvent.click(
			await screen.findByTestId('apply-for-access-button')
		);

		const walletInput = await screen.findByTestId('whitelist-apply-wallet');
		expect(walletInput).toHaveValue(NON_WHITELISTED_WALLET);
		expect(walletInput).toHaveAttribute('readonly');

		fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

		await waitFor(() => {
			expect(
				screen.queryByTestId('whitelist-access-modal')
			).not.toBeInTheDocument();
		});
	});

	it('submits the wallet and optional message, then shows pending status', async () => {
		mockGetCourse.mockResolvedValue(createCourse());

		renderDetailPage();

		fireEvent.click(
			await screen.findByTestId('apply-for-access-button')
		);
		await screen.findByTestId('whitelist-apply-wallet');

		fireEvent.change(screen.getByTestId('whitelist-apply-message'), {
			target: { value: 'I would love early access to this key.' },
		});
		fireEvent.click(screen.getByTestId('whitelist-apply-submit'));

		await waitFor(() => {
			expect(mockApplyForWhitelistAccess).toHaveBeenCalledWith(
				CREATOR_ID,
				{
					walletAddress: NON_WHITELISTED_WALLET,
					message: 'I would love early access to this key.',
				}
			);
		});

		expect(
			await screen.findByTestId('whitelist-apply-pending')
		).toBeInTheDocument();
		expect(
			screen.getByTestId('whitelist-pending-status')
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('apply-for-access-button')
		).not.toBeInTheDocument();
	});

	it('submits an empty message when the optional message is left blank', async () => {
		mockGetCourse.mockResolvedValue(createCourse());

		renderDetailPage();

		fireEvent.click(
			await screen.findByTestId('apply-for-access-button')
		);
		await screen.findByTestId('whitelist-apply-wallet');
		fireEvent.click(screen.getByTestId('whitelist-apply-submit'));

		await waitFor(() => {
			expect(mockApplyForWhitelistAccess).toHaveBeenCalledWith(
				CREATOR_ID,
				{
					walletAddress: NON_WHITELISTED_WALLET,
					message: '',
				}
			);
		});
	});

	it('shows a persisted pending status for a wallet that already applied', async () => {
		window.localStorage.setItem(
			`whitelist-application:${CREATOR_ID}:${NON_WHITELISTED_WALLET}`,
			'pending'
		);
		mockGetCourse.mockResolvedValue(createCourse());

		renderDetailPage();

		await waitFor(() => {
			expect(
				screen.getByTestId('whitelist-pending-status')
			).toBeInTheDocument();
		});

		expect(
			screen.queryByTestId('apply-for-access-button')
		).not.toBeInTheDocument();
	});

	it('shows an API error without marking the application pending', async () => {
		mockApplyForWhitelistAccess.mockRejectedValueOnce(
			new Error('Application already exists')
		);
		mockGetCourse.mockResolvedValue(createCourse());

		renderDetailPage();

		fireEvent.click(
			await screen.findByTestId('apply-for-access-button')
		);
		await screen.findByTestId('whitelist-apply-wallet');
		fireEvent.click(screen.getByTestId('whitelist-apply-submit'));

		expect(await screen.findByRole('alert')).toHaveTextContent(
			'Application already exists'
		);
		expect(
			screen.queryByTestId('whitelist-apply-pending')
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('whitelist-pending-status')
		).not.toBeInTheDocument();
	});

	it('prevents duplicate submissions while a request is in progress', async () => {
		let resolveApplication!: () => void;
		mockApplyForWhitelistAccess.mockImplementationOnce(
			() =>
				new Promise<void>(resolve => {
					resolveApplication = resolve;
				})
		);
		mockGetCourse.mockResolvedValue(createCourse());

		renderDetailPage();

		fireEvent.click(
			await screen.findByTestId('apply-for-access-button')
		);
		await screen.findByTestId('whitelist-apply-wallet');

		const submit = screen.getByTestId('whitelist-apply-submit');
		fireEvent.click(submit);
		fireEvent.click(submit);

		expect(mockApplyForWhitelistAccess).toHaveBeenCalledTimes(1);
		expect(submit).toBeDisabled();

		await act(async () => {
			resolveApplication();
		});

		expect(
			await screen.findByTestId('whitelist-apply-pending')
		).toBeInTheDocument();
	});
});
