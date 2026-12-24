import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { useAccount } from 'wagmi';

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

vi.mock('@/hooks/useSigner', () => ({
	useSigner: () => ({ activeSigner: null }),
}));

import CampaignsPage from '@/pages/CampaignsPage';
import type { Campaign } from '@/utils/campaign.utils';

const WALLET = 'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H';
const HOUR = 60 * 60 * 1000;
const NOW = Date.now();

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { success: false, message } },
		config: {},
		message,
	};
}

function makeCampaign(id: string, overrides: Partial<Campaign> = {}): Campaign {
	return {
		id,
		name: 'Season 4: Creator Cup',
		creatorId: 'creator-1',
		keyName: 'NOVA',
		criteria: { type: 'trade_volume', target: 5000 },
		rewardPoolXlm: 10_000,
		endsAt: new Date(NOW + HOUR).toISOString(),
		walletProgress: 2750,
		claimed: false,
		...overrides,
	};
}

function renderPage() {
	return render(
		<MemoryRouter>
			<CampaignsPage />
		</MemoryRouter>
	);
}

beforeEach(() => {
	mockGet.mockReset();
	vi.mocked(useAccount).mockReturnValue({
		address: WALLET,
		isConnected: true,
	} as unknown as ReturnType<typeof useAccount>);
});

describe('CampaignsPage network integration', () => {
	it('renders grouped campaigns with the wallet progress from the API', async () => {
		mockGet.mockResolvedValueOnce(
			ok({
				campaigns: [
					makeCampaign('active-1', { name: 'Season 4: Creator Cup' }),
					makeCampaign('upcoming-1', {
						name: 'Season 5: Hold Sprint',
						criteria: { type: 'hold_keys', target: 10 },
						startsAt: new Date(NOW + 2 * HOUR).toISOString(),
						endsAt: new Date(NOW + 48 * HOUR).toISOString(),
					}),
					makeCampaign('ended-1', {
						name: 'Season 3: Volume Rush',
						endsAt: new Date(NOW - HOUR).toISOString(),
						walletProgress: 5000,
					}),
				],
			})
		);

		renderPage();

		expect(
			await screen.findByRole('heading', { name: 'Active' })
		).toBeInTheDocument();
		expect(
			screen.getByRole('heading', { name: 'Upcoming' })
		).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Ended' })).toBeInTheDocument();
		const activeCard = screen.getByRole('article', {
			name: 'Season 4: Creator Cup',
		});
		expect(activeCard).toHaveTextContent('Trade 5,000 XLM of NOVA volume');
		expect(
			within(activeCard).getByTestId('campaign-progress-label')
		).toHaveTextContent('2,750 / 5,000');
		expect(within(activeCard).getByText('10,000 XLM')).toBeInTheDocument();
		expect(mockGet).toHaveBeenCalledWith('/campaigns', {
			params: { wallet: WALLET },
		});
	});

	it('shows a loading state while the campaigns request is pending', () => {
		mockGet.mockImplementationOnce(() => new Promise(() => {}));

		renderPage();

		expect(
			screen.getByRole('heading', { name: 'Campaigns' })
		).toBeInTheDocument();
		expect(screen.queryByRole('article')).not.toBeInTheDocument();
		expect(screen.queryByText('No campaigns yet')).not.toBeInTheDocument();
	});

	it('shows the empty state when the API returns no campaigns', async () => {
		mockGet.mockResolvedValueOnce(ok([]));

		renderPage();

		expect(await screen.findByText('No campaigns yet')).toBeInTheDocument();
		expect(
			screen.getByText(
				'There are no seasonal campaigns right now. Check back soon.'
			)
		).toBeInTheDocument();
		expect(mockGet).toHaveBeenCalledWith('/campaigns', {
			params: { wallet: WALLET },
		});
	});

	it('shows the error state and retries the request from the Try again button', async () => {
		const user = userEvent.setup();
		mockGet
			.mockRejectedValueOnce(axiosError(503, 'Campaign indexer down'))
			.mockResolvedValueOnce(
				ok([makeCampaign('active-1', { name: 'Season 4: Creator Cup' })])
			);

		renderPage();

		expect(
			await screen.findByText("Couldn't load campaigns")
		).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Try again' }));

		expect(
			await screen.findByRole('article', { name: 'Season 4: Creator Cup' })
		).toBeInTheDocument();
		await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
		expect(mockGet).toHaveBeenLastCalledWith('/campaigns', {
			params: { wallet: WALLET },
		});
	});
});
