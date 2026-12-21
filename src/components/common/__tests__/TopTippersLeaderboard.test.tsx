// src/components/common/__tests__/TopTippersLeaderboard.test.tsx
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import TopTippersLeaderboard from '@/components/common/TopTippersLeaderboard';
import type { TipLeaderboardEntry } from '@/services/tips.service';

const entries: TipLeaderboardEntry[] = [
	{ rank: 1, wallet: 'wallet-a', totalTipped: 100, lastTipAt: '2026-01-02T00:00:00Z' },
	{ rank: 2, wallet: 'wallet-b', totalTipped: 50, lastTipAt: '2026-01-01T00:00:00Z' },
	{ rank: 3, wallet: 'wallet-c', totalTipped: 25, lastTipAt: '2026-01-03T00:00:00Z' },
];

describe('TopTippersLeaderboard', () => {
	it('renders entries sorted by total tipped with rank, wallet, total, and last tip date', () => {
		render(<TopTippersLeaderboard entries={entries} />);

		const rows = screen.getAllByTestId('top-tipper-row');
		expect(rows).toHaveLength(3);

		const ranks = screen.getAllByTestId('top-tipper-rank');
		expect(ranks[0]).toHaveTextContent('#1');
		expect(screen.getByText('wallet-a')).toBeInTheDocument();
		expect(screen.getByText('100')).toBeInTheDocument();
		expect(screen.getAllByTestId('top-tipper-total')[0]).toHaveTextContent('100');
		expect(screen.getAllByTestId('top-tipper-last-tip')[0]).toBeInTheDocument();
	});

	it('renders ranks in order', () => {
		render(<TopTippersLeaderboard entries={entries} />);

		const ranks = screen.getAllByTestId('top-tipper-rank');
		expect(ranks[0]).toHaveTextContent('#1');
		expect(ranks[1]).toHaveTextContent('#2');
		expect(ranks[2]).toHaveTextContent('#3');
	});

	it('shows an empty state when there are no tippers', () => {
		render(<TopTippersLeaderboard entries={[]} />);

		expect(screen.getByTestId('top-tippers-empty')).toBeInTheDocument();
		expect(screen.queryByTestId('top-tippers-list')).not.toBeInTheDocument();
	});
});
