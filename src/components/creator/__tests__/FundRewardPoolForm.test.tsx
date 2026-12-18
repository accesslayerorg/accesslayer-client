import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FundRewardPoolForm from '../FundRewardPoolForm';
import { stakingPoolService } from '@/services/stakingPool.service';
import { renderWithProviders, TEST_CREATOR_ADDRESS } from '@/test';

vi.mock('@/services/stakingPool.service', () => ({
	stakingPoolService: {
		getRewardPool: vi.fn(),
		fundRewardPool: vi
			.fn()
			.mockResolvedValue({ transactionHash: 'fundingtx', pool: {} }),
	},
}));

const POOL = {
	poolBalanceXlm: 700,
	totalStakedXlm: 10_000,
	rewardRate: 0.12,
	projectedRewardRate: 0.15,
	daysOfRewardsRemaining: 14,
};

describe('FundRewardPoolForm (#1023)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		(
			stakingPoolService.getRewardPool as ReturnType<typeof vi.fn>
		).mockResolvedValue(POOL);
	});

	it('shows the pool balance and current reward rate', async () => {
		renderWithProviders(<FundRewardPoolForm keyId="key_1" />, {
			wallet: { address: TEST_CREATOR_ADDRESS },
		});

		await waitFor(() => {
			expect(screen.getByText('700 XLM')).toBeInTheDocument();
			expect(screen.getByTestId('projected-reward-rate')).toHaveTextContent(
				'12.00% APR'
			);
		});
	});

	it('recalculates the estimated reward rate as the amount changes', async () => {
		renderWithProviders(<FundRewardPoolForm keyId="key_1" />, {
			wallet: { address: TEST_CREATOR_ADDRESS },
		});

		await screen.findByTestId('fund-reward-pool-form');

		const initial = screen.getByTestId('projected-reward-rate');
		expect(initial.textContent).toContain('12.00%');

		await userEvent.type(screen.getByTestId('fund-pool-amount'), '300');
		await waitFor(() => {
			// 300 into (700 + 300) weights the projected 15% rate by 0.3 →
			// 0.12 * 0.7 + 0.15 * 0.3 = 12.90%
			expect(
				screen.getByTestId('projected-reward-rate').textContent
			).toContain('12.90%');
		});
	});

	it('submits the funding transaction with the entered amount', async () => {
		renderWithProviders(<FundRewardPoolForm keyId="key_1" />, {
			wallet: { address: TEST_CREATOR_ADDRESS },
		});

		await screen.findByTestId('fund-reward-pool-form');
		await userEvent.type(screen.getByTestId('fund-pool-amount'), '300');
		await userEvent.click(screen.getByTestId('fund-pool-submit'));

		await waitFor(() => {
			expect(stakingPoolService.fundRewardPool).toHaveBeenCalledWith(
				'key_1',
				expect.any(String),
				{ amountXlm: 300 }
			);
		});
	});

	it('warns when the pool covers fewer than 7 days of rewards', async () => {
		(
			stakingPoolService.getRewardPool as ReturnType<typeof vi.fn>
		).mockResolvedValue({
			...POOL,
			daysOfRewardsRemaining: 5,
		});
		renderWithProviders(<FundRewardPoolForm keyId="key_1" />, {
			wallet: { address: TEST_CREATOR_ADDRESS },
		});

		await waitFor(() => {
			expect(
				screen.getByTestId('low-balance-warning').textContent
			).toContain('5 day(s)');
		});
	});

	it('does not show the warning above the threshold', async () => {
		renderWithProviders(<FundRewardPoolForm keyId="key_1" />, {
			wallet: { address: TEST_CREATOR_ADDRESS },
		});

		await screen.findByTestId('fund-reward-pool-form');
		expect(
			screen.queryByTestId('low-balance-warning')
		).not.toBeInTheDocument();
	});
});
