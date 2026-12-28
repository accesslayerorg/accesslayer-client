import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ParityDeviationPreview } from '../ParityDeviationPreview';
import { computeSwapParity } from '@/utils/swapParity.utils';

const ONE_XLM = 10_000_000;

function parityAt(desiredAmount: number, toleranceBps = 500) {
	return computeSwapParity({
		offeredPriceStroops: ONE_XLM,
		offeredAmount: 100,
		desiredPriceStroops: ONE_XLM,
		desiredAmount,
		maxDeviationBps: toleranceBps,
	});
}

describe('ParityDeviationPreview (#1650)', () => {
	it('renders nothing until both legs are computable', () => {
		const { container } = render(
			<ParityDeviationPreview
				parity={computeSwapParity({
					offeredPriceStroops: ONE_XLM,
					offeredAmount: 1,
					desiredPriceStroops: 0,
					desiredAmount: 1,
				})}
			/>
		);

		expect(container).toBeEmptyDOMElement();
	});

	it('shows the deviation percentage inside tolerance', () => {
		render(<ParityDeviationPreview parity={parityAt(103)} />);

		expect(screen.getByTestId('swap-parity-deviation')).toHaveTextContent(
			'3.00%'
		);
		expect(screen.getByTestId('swap-parity-message')).toHaveTextContent(
			'Within the 5.00% tolerance'
		);
		expect(screen.getByTestId('swap-parity-preview').className).toContain(
			'emerald'
		);
	});

	it('switches colour and message when deviation exceeds tolerance', () => {
		render(<ParityDeviationPreview parity={parityAt(120)} />);

		const preview = screen.getByTestId('swap-parity-preview');
		expect(preview.className).toContain('red');
		expect(screen.getByTestId('swap-parity-deviation').className).toContain(
			'text-red-300'
		);
		expect(screen.getByTestId('swap-parity-message')).toHaveTextContent(
			'exceeds the 5.00% tolerance'
		);
	});

	it('keeps the tolerance boundary green', () => {
		render(<ParityDeviationPreview parity={parityAt(105)} />);

		expect(screen.getByTestId('swap-parity-deviation')).toHaveTextContent(
			'5.00%'
		);
		expect(screen.getByTestId('swap-parity-preview').className).toContain(
			'emerald'
		);
	});

	it('lists the value of both legs', () => {
		render(
			<ParityDeviationPreview
				parity={parityAt(103)}
				offeredKeyName="Ada Keys"
				desiredKeyName="Grace Keys"
			/>
		);

		expect(screen.getByText(/of Ada Keys/)).toBeInTheDocument();
		expect(screen.getByText(/of Grace Keys/)).toBeInTheDocument();
	});
});
