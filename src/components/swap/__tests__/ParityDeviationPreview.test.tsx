import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ParityDeviationPreview } from '../ParityDeviationPreview';
import { computeSwapParity } from '@/utils/swapParity.utils';

/** Stellar amounts are denominated in stroops: 1 XLM = 10,000,000 stroops. */
const STROOPS_PER_XLM = 10_000_000;
/** Both keys trade at 1 XLM, so the amounts alone drive the parity. */
const key = { priceStroops: STROOPS_PER_XLM };

const parityFor = (offeredAmount: number, desiredAmount: number) =>
	computeSwapParity({
		offeredAmount,
		desiredAmount,
		offeredKey: key,
		desiredKey: key,
	});

describe('ParityDeviationPreview (#1650)', () => {
	afterEach(cleanup);

	it('renders nothing when the legs cannot be priced', () => {
		const { container } = render(
			<ParityDeviationPreview parity={parityFor(0, 1)} />
		);
		expect(container).toBeEmptyDOMElement();
	});

	it('shows both legs at current prices', () => {
		render(
			<ParityDeviationPreview
				parity={parityFor(2, 1)}
				offeredKeyName="Ada Keys"
				desiredKeyName="Grace Keys"
			/>
		);

		expect(screen.getByText('Ada Keys')).toBeInTheDocument();
		expect(screen.getByText('Grace Keys')).toBeInTheDocument();
		// 2 keys at 1 XLM against 1 key at 1 XLM.
		expect(screen.getByTestId('swap-parity-offered-value')).toHaveTextContent(
			'2 XLM'
		);
		expect(screen.getByTestId('swap-parity-desired-value')).toHaveTextContent(
			'1 XLM'
		);
	});

	it('warns and names the tolerance when the deviation is too wide', () => {
		render(<ParityDeviationPreview parity={parityFor(2, 1)} />);

		expect(screen.getByTestId('swap-parity-deviation')).toHaveTextContent(
			'Parity deviation 100.00% (10000 bps)'
		);
		expect(screen.getByTestId('swap-parity-deviation')).toHaveTextContent(
			'above the 5.00% tolerance'
		);
		expect(screen.getByTestId('swap-parity-blocked')).toHaveTextContent(
			'within 5.00% of equal value'
		);
		expect(screen.getByTestId('swap-parity-preview')).toHaveAttribute(
			'data-parity-state',
			'blocked'
		);
		expect(screen.getByTestId('swap-parity-preview').className).toContain(
			'border-red-500/40'
		);
	});

	it('confirms a swap inside the tolerance', () => {
		render(<ParityDeviationPreview parity={parityFor(2, 2)} />);

		expect(screen.getByTestId('swap-parity-deviation')).toHaveTextContent(
			'Parity deviation 0.00%'
		);
		expect(screen.getByTestId('swap-parity-deviation')).toHaveTextContent(
			'within the 5.00% tolerance'
		);
		expect(screen.queryByTestId('swap-parity-blocked')).not.toBeInTheDocument();
		expect(screen.getByTestId('swap-parity-preview')).toHaveAttribute(
			'data-parity-state',
			'within-tolerance'
		);
		expect(screen.getByTestId('swap-parity-preview').className).toContain(
			'border-emerald-500/30'
		);
	});

	it('switches colour exactly at the tolerance boundary', () => {
		// 1.05 keys for 1 key is 500 bps: at the tolerance, still allowed.
		const { unmount } = render(
			<ParityDeviationPreview parity={parityFor(1.05, 1)} />
		);
		expect(screen.getByTestId('swap-parity-preview')).toHaveAttribute(
			'data-parity-state',
			'within-tolerance'
		);
		expect(screen.queryByTestId('swap-parity-blocked')).not.toBeInTheDocument();
		unmount();

		// 1.06 keys for 1 key is 600 bps: over tolerance, blocked and red.
		render(<ParityDeviationPreview parity={parityFor(1.06, 1)} />);
		expect(screen.getByTestId('swap-parity-preview')).toHaveAttribute(
			'data-parity-state',
			'blocked'
		);
		expect(screen.getByTestId('swap-parity-blocked')).toBeInTheDocument();
	});
});
