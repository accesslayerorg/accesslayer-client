import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { BondStatusView } from '../BondStatusPanel';
import {
	getGovernanceProposalPath,
	summarizeBond,
	type BondStatusResponse,
} from '@/utils/bondStatus.utils';

const XLM = 10_000_000n;

function status(
	overrides: Partial<BondStatusResponse> = {}
): BondStatusResponse {
	return {
		keyId: 'k1',
		depositedStroops: (1000n * XLM).toString(),
		slashedStroops: (100n * XLM).toString(),
		slashHistory: [
			{
				id: 'a',
				slashedAt: '2026-01-05T00:00:00Z',
				slashBps: 500,
				slashedAmountStroops: (50n * XLM).toString(),
				reason: 'Missed milestone',
				proposalId: '7',
			},
			{
				id: 'b',
				slashedAt: '2026-02-05T00:00:00Z',
				slashBps: 500,
				slashedAmountStroops: (50n * XLM).toString(),
				reason: 'Inactivity',
				proposalId: null,
			},
		],
		...overrides,
	};
}

const renderView = (s: BondStatusResponse) =>
	render(
		<MemoryRouter>
			<BondStatusView status={s} />
		</MemoryRouter>
	);

describe('summarizeBond', () => {
	it('computes releasable as deposited minus slashed', () => {
		const s = summarizeBond(status());
		expect(s.releasable).toBe(900n * XLM);
	});
	it('does not flag exactly 50% but flags just above', () => {
		expect(
			summarizeBond(status({ slashedStroops: (500n * XLM).toString() }))
				.exceedsWarningThreshold
		).toBe(false);
		expect(
			summarizeBond(status({ slashedStroops: (500n * XLM + 1n).toString() }))
				.exceedsWarningThreshold
		).toBe(true);
	});
	it('clamps releasable at zero', () => {
		expect(
			summarizeBond(status({ slashedStroops: (2000n * XLM).toString() }))
				.releasable
		).toBe(0n);
	});
});

describe('BondStatusView', () => {
	it('shows amounts, release note, and no warning under threshold', () => {
		renderView(status());
		expect(screen.getByTestId('bond-deposited')).toHaveTextContent(
			'1,000 XLM'
		);
		expect(screen.getByTestId('bond-slashed')).toHaveTextContent('100 XLM');
		expect(screen.getByTestId('bond-releasable')).toHaveTextContent(
			'900 XLM'
		);
		expect(screen.getByText(/deprecation is finalized/i)).toBeInTheDocument();
		expect(
			screen.queryByTestId('bond-slash-warning')
		).not.toBeInTheDocument();
	});

	it('shows warning when slashed exceeds 50%', () => {
		renderView(status({ slashedStroops: (600n * XLM).toString() }));
		expect(screen.getByTestId('bond-slash-warning')).toBeInTheDocument();
	});

	it('renders slash history newest first with governance links', () => {
		renderView(status());
		const rows = screen.getAllByTestId('bond-slash-row');
		expect(rows).toHaveLength(2);
		expect(within(rows[0]).getByText('Inactivity')).toBeInTheDocument();
		expect(within(rows[0]).getByText('—')).toBeInTheDocument();
		expect(within(rows[1]).getByText('5.00%')).toBeInTheDocument();
		expect(within(rows[1]).getByText('50 XLM')).toBeInTheDocument();
		expect(
			within(rows[1]).getByRole('link', { name: 'Proposal 7' })
		).toHaveAttribute('href', getGovernanceProposalPath('7'));
		expect(getGovernanceProposalPath('7')).toBe('/governance/7');
	});

	it('shows empty state with no slashes', () => {
		renderView(status({ slashHistory: [], slashedStroops: '0' }));
		expect(
			screen.getByText(/No slashes have been applied/)
		).toBeInTheDocument();
	});
});
