import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ReferralDashboard from '../ReferralDashboard';

describe('ReferralDashboard', () => {
	it('shows tier progress, earnings rows, and triggers claim', async () => {
		const onClaim = vi.fn().mockResolvedValue(undefined);
		render(
			<ReferralDashboard
				address="GABC"
				onClaim={onClaim}
				data={{
					referralCode: 'REF123',
					referralCount: 7,
					currentTier: 'Silver',
					nextTier: 'Gold',
					nextMilestone: 15,
					totalEarned: 4,
					pendingClaim: 1.5,
					trades: [
						{
							referredWallet: 'G123456789012',
							tradeDate: '2026-12-20T10:00:00Z',
							tradeFee: 10,
							rewardEarned: 4,
						},
					],
				}}
			/>
		);

		expect(screen.getByTestId('current-tier')).toHaveTextContent('Silver');
		expect(screen.getByTestId('referral-count')).toHaveTextContent('7');
		expect(screen.getByTestId('tier-progress')).toHaveAttribute('aria-valuenow', '20');
		expect(screen.getByText('G12345...9012')).toBeInTheDocument();
		expect(screen.getAllByText('4.00 XLM')).toHaveLength(2);

		await userEvent.click(screen.getByTestId('pending-claim-button'));
		expect(onClaim).toHaveBeenCalledOnce();
	});
});
