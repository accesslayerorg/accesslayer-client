// src/components/common/__tests__/TipsTab.test.tsx
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import TipsTab from '@/components/common/TipsTab';

vi.mock('@/hooks/useTips', () => ({
	useTipsLeaderboard: vi.fn(),
	useRecentTips: vi.fn(),
	useSendTip: vi.fn(),
}));

import { useTipsLeaderboard, useRecentTips, useSendTip } from '@/hooks/useTips';

const mockedUseTipsLeaderboard = vi.mocked(useTipsLeaderboard);
const mockedUseRecentTips = vi.mocked(useRecentTips);
const mockedUseSendTip = vi.mocked(useSendTip);

const leaderboard = [
	{ rank: 1, wallet: 'wallet-a', totalTipped: 100, lastTipAt: '2026-01-02T00:00:00Z' },
];
const recentTips = [
	{ id: 'tip-1', wallet: 'wallet-a', amount: 10, message: 'Great key!', createdAt: '2026-01-02T00:00:00Z' },
];

const mutateAsync = vi.fn().mockResolvedValue({
	txHash: 'tx-1',
	amount: 10,
	message: 'Great key!',
});

function renderTab() {
	mockedUseTipsLeaderboard.mockReturnValue({ data: leaderboard, isLoading: false });
	mockedUseRecentTips.mockReturnValue({ data: recentTips, isLoading: false });
	mockedUseSendTip.mockReturnValue({ mutateAsync, isPending: false });

	return render(<TipsTab creatorId="creator-1" creatorName="Alex Rivers" />);
}

describe('TipsTab', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('renders the top tippers leaderboard and recent tips feed sections', () => {
		renderTab();

		expect(screen.getByTestId('tips-tab')).toBeInTheDocument();
		expect(screen.getByTestId('top-tippers-list')).toBeInTheDocument();
		expect(screen.getByTestId('recent-tips-feed')).toBeInTheDocument();
		expect(screen.getAllByText('wallet-a')).toHaveLength(2);
	});

	it('opens the Send Tip dialog when the Send Tip button is clicked', () => {
		renderTab();

		fireEvent.click(screen.getByTestId('send-tip-button'));

		expect(screen.getByTestId('send-tip-dialog-amount')).toBeInTheDocument();
	});

	it('calls send and closes the dialog after submitting a tip', async () => {
		renderTab();

		fireEvent.click(screen.getByTestId('send-tip-button'));

		fireEvent.change(screen.getByTestId('send-tip-dialog-amount'), {
			target: { value: '25' },
		});
		fireEvent.click(screen.getByTestId('send-tip-dialog-send'));

		await waitFor(() => {
			expect(mutateAsync).toHaveBeenCalledWith({ amount: 25, message: null });
		});

		expect(screen.queryByTestId('send-tip-dialog-amount')).not.toBeInTheDocument();
	});
});
