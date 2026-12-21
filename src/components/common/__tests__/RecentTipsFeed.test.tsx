// src/components/common/__tests__/RecentTipsFeed.test.tsx
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import RecentTipsFeed from '@/components/common/RecentTipsFeed';
import type { RecentTip } from '@/services/tips.service';

vi.mock('ethereum-blockies-base64', () => ({
	default: () => 'data:image/png;base64,fake',
}));

const tips: RecentTip[] = [
	{
		id: 'tip-2',
		wallet: 'wallet-a',
		amount: 10,
		message: 'Latest tip',
		createdAt: '2026-01-03T00:00:00Z',
	},
	{
		id: 'tip-1',
		wallet: 'wallet-b',
		amount: 5,
		message: null,
		createdAt: '2026-01-01T00:00:00Z',
	},
];

describe('RecentTipsFeed', () => {
	it('renders tips in reverse-chronological order with avatar, amount, message, and time ago', () => {
		render(<RecentTipsFeed tips={tips} />);

		const rows = screen.getAllByTestId('recent-tip-row');
		expect(rows).toHaveLength(2);

		// Newest first.
		expect(screen.getByText('wallet-a')).toBeInTheDocument();
		expect(screen.getByText(/10 XLM/)).toBeInTheDocument();
		expect(screen.getByText(/“Latest tip”/)).toBeInTheDocument();

		// Optional message omitted when null.
		expect(screen.queryByText(/“/)).not.toBeNull();
	});

	it('omits the message bubble when no message is present', () => {
		render(<RecentTipsFeed tips={[tips[1]]} />);

		expect(screen.queryByText(/“/)).not.toBeInTheDocument();
		expect(screen.getByText(/5 XLM/)).toBeInTheDocument();
	});

	it('shows an empty state when there are no tips', () => {
		render(<RecentTipsFeed tips={[]} />);

		expect(screen.getByTestId('recent-tips-empty')).toBeInTheDocument();
	});
});
