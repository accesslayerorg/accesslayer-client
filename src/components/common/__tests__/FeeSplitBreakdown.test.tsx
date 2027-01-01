/**
 * Tests for the fee split section on the trade confirmation modal (#1671):
 * collapsed by default, expand toggle, three destination rows with basis
 * points percentages and estimated amounts, tooltips, and loading / error
 * states.
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import FeeSplitBreakdown from '../FeeSplitBreakdown';
import { STROOPS_PER_XLM } from '@/constants/stellar';
import type { FeeSplitConfig } from '@/utils/feeSplit.utils';

const CONFIG: FeeSplitConfig = {
	treasuryBps: 4000,
	creatorBps: 3000,
	lpPoolBps: 3000,
};

// 10 XLM total fee → 4 XLM / 3 XLM / 3 XLM.
const TOTAL_FEE = 10 * STROOPS_PER_XLM;

function renderComponent(
	props: Partial<React.ComponentProps<typeof FeeSplitBreakdown>> = {}
) {
	return render(
		<FeeSplitBreakdown
			config={CONFIG}
			totalFeeStroops={TOTAL_FEE}
			isLoading={false}
			error={null}
			onRetry={vi.fn()}
			{...props}
		/>
	);
}

describe('FeeSplitBreakdown (#1671)', () => {
	it('is collapsed by default and expands with the toggle', () => {
		renderComponent();

		expect(screen.getByTestId('fee-split-section')).toBeInTheDocument();
		const toggle = screen.getByTestId('fee-split-toggle');
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(screen.queryByTestId('fee-split-content')).not.toBeInTheDocument();

		fireEvent.click(toggle);

		expect(toggle).toHaveAttribute('aria-expanded', 'true');
		expect(screen.getByTestId('fee-split-content')).toBeInTheDocument();
	});

	it('shows Treasury, Creator and LP Pool rows with bps percentages and amounts', () => {
		renderComponent();
		fireEvent.click(screen.getByTestId('fee-split-toggle'));

		const treasury = screen.getByTestId('fee-split-row-treasury');
		const creator = screen.getByTestId('fee-split-row-creator');
		const lpPool = screen.getByTestId('fee-split-row-lpPool');

		expect(treasury).toHaveTextContent('Treasury');
		expect(treasury).toHaveTextContent('4000 bps (40%)');
		expect(treasury).toHaveTextContent('4 XLM');

		expect(creator).toHaveTextContent('Creator');
		expect(creator).toHaveTextContent('3000 bps (30%)');
		expect(creator).toHaveTextContent('3 XLM');

		expect(lpPool).toHaveTextContent('LP Pool');
		expect(lpPool).toHaveTextContent('3000 bps (30%)');
		expect(lpPool).toHaveTextContent('3 XLM');
	});

	it('renders percentages that add up to 100%', () => {
		renderComponent({
			config: { treasuryBps: 2500, creatorBps: 5000, lpPoolBps: 2500 },
		});
		fireEvent.click(screen.getByTestId('fee-split-toggle'));

		const shares = ['treasury', 'creator', 'lpPool'].map(id =>
			Number(
				screen
					.getByTestId(`fee-split-${id}-share`)
					.textContent?.match(/\(([\d.]+)%\)/)?.[1]
			)
		);
		expect(shares.reduce((sum, value) => sum + value, 0)).toBe(100);
	});

	it('collapses again when the split config changes', () => {
		const { rerender } = renderComponent();
		fireEvent.click(screen.getByTestId('fee-split-toggle'));
		expect(screen.getByTestId('fee-split-content')).toBeInTheDocument();

		rerender(
			<FeeSplitBreakdown
				config={{ treasuryBps: 5000, creatorBps: 2500, lpPoolBps: 2500 }}
				totalFeeStroops={TOTAL_FEE}
				isLoading={false}
				error={null}
				onRetry={vi.fn()}
			/>
		);

		expect(screen.queryByTestId('fee-split-content')).not.toBeInTheDocument();
		expect(screen.getByTestId('fee-split-toggle')).toHaveAttribute(
			'aria-expanded',
			'false'
		);
	});

	it('shows a tooltip explaining each destination', () => {
		renderComponent();
		fireEvent.click(screen.getByTestId('fee-split-toggle'));

		const tooltips = screen.getAllByRole('tooltip');
		expect(tooltips).toHaveLength(3);
		expect(tooltips[0]).toHaveTextContent(/Protocol treasury/i);
		expect(tooltips[1]).toHaveTextContent(/Creator earnings/i);
		expect(tooltips[2]).toHaveTextContent(/LP reward pool/i);

		expect(screen.getByTestId('fee-split-treasury-tooltip')).toHaveAttribute(
			'aria-label',
			'Treasury info'
		);
	});

	it('renders the loading state while the split is fetched', () => {
		renderComponent({ config: null, isLoading: true });

		expect(screen.getByTestId('fee-split-loading')).toBeInTheDocument();
		expect(screen.queryByTestId('fee-split-section')).not.toBeInTheDocument();
	});

	it('renders the error state with retry', () => {
		const onRetry = vi.fn();
		renderComponent({
			config: null,
			error: 'fee split unavailable',
			onRetry,
		});

		expect(screen.getByTestId('fee-split-error')).toBeInTheDocument();
		fireEvent.click(screen.getByTestId('fee-split-retry'));
		expect(onRetry).toHaveBeenCalledTimes(1);
	});

	it('renders nothing when no split is configured', () => {
		renderComponent({ config: null });

		expect(screen.queryByTestId('fee-split-section')).not.toBeInTheDocument();
		expect(screen.queryByTestId('fee-split-loading')).not.toBeInTheDocument();
		expect(screen.queryByTestId('fee-split-error')).not.toBeInTheDocument();
	});
});
