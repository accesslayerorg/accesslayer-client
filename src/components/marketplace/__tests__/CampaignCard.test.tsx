import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CampaignCard from '@/components/marketplace/CampaignCard';
import { renderWithProviders } from '@/test';
import type { Campaign, CampaignStatus } from '@/utils/campaign.utils';

const NOW = Date.parse('2026-10-20T12:00:00Z');
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function makeCampaign(overrides: Partial<Campaign> = {}): Campaign {
	return {
		id: 'a',
		name: 'Season 1',
		creatorId: 'creator-a',
		keyName: 'NOVA',
		criteria: { type: 'hold_keys', target: 10 },
		rewardPoolXlm: 5000,
		endsAt: new Date(NOW + HOUR).toISOString(),
		walletProgress: 4,
		...overrides,
	};
}

interface RenderOptions {
	campaign?: Partial<Campaign>;
	showProgress?: boolean;
	status?: CampaignStatus;
	onClaim?: (campaignId: string) => void;
	isClaiming?: boolean;
}

function renderCard({
	campaign,
	showProgress = true,
	status,
	onClaim,
	isClaiming,
}: RenderOptions = {}) {
	return renderWithProviders(
		<CampaignCard
			campaign={makeCampaign(campaign)}
			nowMs={NOW}
			showProgress={showProgress}
			status={status}
			onClaim={onClaim}
			isClaiming={isClaiming}
		/>
	);
}

describe('CampaignCard (#1682)', () => {
	afterEach(cleanup);

	it('renders the key link, title, criteria, reward pool and active countdown', () => {
		renderCard();

		const card = screen.getByTestId('campaign-card-a');
		expect(card).toHaveAttribute('data-status', 'active');
		expect(
			screen.getByRole('heading', { name: 'Season 1' })
		).toBeInTheDocument();
		const keyLink = screen.getByRole('link', { name: 'NOVA' });
		expect(keyLink).toHaveAttribute('href', '/creator/creator-a');
		expect(within(card).getByTestId('campaign-criteria')).toHaveTextContent(
			'Hold 10 NOVA keys'
		);
		expect(
			within(card).getByTestId('campaign-reward-pool')
		).toHaveTextContent('5,000 XLM');
		expect(within(card).getByRole('timer')).toHaveTextContent('1h 0m 0s');
	});

	it('describes trade volume criteria', () => {
		renderCard({
			campaign: {
				criteria: { type: 'trade_volume', target: 2500 },
				walletProgress: 1000,
			},
		});

		expect(screen.getByTestId('campaign-criteria')).toHaveTextContent(
			'Trade 2,500 XLM of NOVA volume'
		);
		expect(screen.getByTestId('campaign-progress-label')).toHaveTextContent(
			'1,000 / 2,500'
		);
	});

	it('labels an upcoming campaign with its start countdown', () => {
		renderCard({
			campaign: {
				startsAt: new Date(NOW + 2 * DAY + 3 * HOUR).toISOString(),
				endsAt: new Date(NOW + 10 * DAY).toISOString(),
			},
			status: 'upcoming',
		});

		expect(screen.getByText('Starts in')).toBeInTheDocument();
		expect(screen.getByRole('timer')).toHaveTextContent('2d 3h 0m');
	});

	it('falls back to "Soon" when an upcoming campaign has no start time', () => {
		renderCard({
			campaign: { startsAt: null },
			status: 'upcoming',
		});

		expect(screen.getByRole('timer')).toHaveTextContent('Soon');
	});

	it('shows Ended for ended campaigns and expired active countdowns', () => {
		const { unmount } = renderCard({
			campaign: { endsAt: new Date(NOW + HOUR).toISOString() },
			status: 'ended',
		});
		expect(screen.getByText('Time left')).toBeInTheDocument();
		expect(screen.getByRole('timer')).toHaveTextContent('Ended');
		unmount();

		renderCard({
			campaign: { endsAt: new Date(NOW - HOUR).toISOString() },
		});
		expect(screen.getByRole('timer')).toHaveTextContent('Ended');
	});

	it('shows progress and the Eligible badge only once the wallet qualifies', () => {
		const { unmount } = renderCard({ campaign: { walletProgress: 4 } });
		expect(screen.getByTestId('campaign-progress-label')).toHaveTextContent(
			'4 / 10'
		);
		expect(screen.getByTestId('campaign-progress-bar')).toHaveAttribute(
			'aria-valuenow',
			'40'
		);
		expect(
			screen.queryByTestId('campaign-eligible-badge')
		).not.toBeInTheDocument();
		unmount();

		renderCard({ campaign: { walletProgress: 10 } });
		expect(screen.getByTestId('campaign-eligible-badge')).toHaveTextContent(
			'Eligible'
		);
		expect(screen.getByTestId('campaign-progress-bar')).toHaveAttribute(
			'aria-valuenow',
			'100'
		);
	});

	it('hides progress, eligibility and claim controls when no wallet is connected', () => {
		renderCard({
			campaign: {
				endsAt: new Date(NOW - HOUR).toISOString(),
				walletProgress: 10,
				claimed: false,
			},
			showProgress: false,
			status: 'ended',
			onClaim: vi.fn(),
		});

		expect(
			screen.queryByTestId('campaign-progress-bar')
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('campaign-progress-label')
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('campaign-eligible-badge')
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('campaign-claimed-badge')
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: 'Claim reward' })
		).not.toBeInTheDocument();
	});

	it('shows the Claimed badge instead of the claim button once claimed', () => {
		renderCard({
			campaign: {
				endsAt: new Date(NOW - HOUR).toISOString(),
				walletProgress: 10,
				claimed: true,
			},
			status: 'ended',
			onClaim: vi.fn(),
		});

		expect(screen.getByTestId('campaign-claimed-badge')).toHaveTextContent(
			'Claimed'
		);
		expect(
			screen.queryByTestId('campaign-eligible-badge')
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: 'Claim reward' })
		).not.toBeInTheDocument();
	});

	it('offers a claim for an ended campaign the wallet qualified for', async () => {
		const onClaim = vi.fn();
		const user = userEvent.setup();
		renderCard({
			campaign: {
				endsAt: new Date(NOW - HOUR).toISOString(),
				walletProgress: 10,
			},
			status: 'ended',
			onClaim,
		});

		const button = screen.getByRole('button', { name: 'Claim reward' });
		await user.click(button);
		expect(onClaim).toHaveBeenCalledExactlyOnceWith('a');
	});

	it('disables the claim button and shows progress while a claim is pending', () => {
		renderCard({
			campaign: {
				endsAt: new Date(NOW - HOUR).toISOString(),
				walletProgress: 10,
			},
			status: 'ended',
			onClaim: vi.fn(),
			isClaiming: true,
		});

		const button = screen.getByRole('button', { name: 'Claiming…' });
		expect(button).toBeDisabled();
		expect(
			screen.queryByRole('button', { name: 'Claim reward' })
		).not.toBeInTheDocument();
	});

	it('hides the claim button when no claim handler is supplied', () => {
		renderCard({
			campaign: {
				endsAt: new Date(NOW - HOUR).toISOString(),
				walletProgress: 10,
			},
			status: 'ended',
		});

		expect(
			screen.queryByRole('button', { name: 'Claim reward' })
		).not.toBeInTheDocument();
	});

	it('does not offer a claim to wallets that missed the criteria', () => {
		renderCard({
			campaign: {
				endsAt: new Date(NOW - HOUR).toISOString(),
				walletProgress: 4,
			},
			status: 'ended',
			onClaim: vi.fn(),
		});

		expect(
			screen.queryByRole('button', { name: 'Claim reward' })
		).not.toBeInTheDocument();
	});
});
