import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import KeyFeeTierIndicator from '@/components/common/KeyFeeTierIndicator';
import type { KeyFeeTier } from '@/utils/keyFeeTier.utils';

const ACTIVE_TIER: KeyFeeTier = {
	feeBps: 250,
	tierName: 'Silver',
	currentTierThreshold: 1000,
	nextTierThreshold: 5000,
	nextTierFeeBps: 150,
	volume24h: 3000,
	userVolume24h: 650,
	volumeGapToNextTier: 2000,
	isMaxTier: false,
};

const MAX_TIER: KeyFeeTier = {
	feeBps: 50,
	tierName: 'Platinum',
	currentTierThreshold: 25000,
	nextTierThreshold: null,
	volume24h: 32000,
	userVolume24h: 4500,
	volumeGapToNextTier: null,
	isMaxTier: true,
};

describe('KeyFeeTierIndicator', () => {
	it('renders loading skeleton while fetching', () => {
		render(<KeyFeeTierIndicator isLoading={true} />);
		expect(screen.getByTestId('fee-tier-loading')).toBeInTheDocument();
	});

	it('renders nothing when feeTier is absent', () => {
		const { container } = render(<KeyFeeTierIndicator feeTier={null} />);
		expect(container).toBeEmptyDOMElement();
	});

	it('displays current fee_bps converted to percentage on the chip', () => {
		render(<KeyFeeTierIndicator feeTier={ACTIVE_TIER} />);

		expect(screen.getByTestId('fee-tier-chip')).toHaveTextContent('Silver');
		expect(screen.getByTestId('fee-tier-rate')).toHaveTextContent('2.5%');
	});

	it('displays user 24h volume contribution and accurate progress bar', () => {
		render(<KeyFeeTierIndicator feeTier={ACTIVE_TIER} />);

		expect(screen.getByTestId('fee-tier-user-volume')).toHaveTextContent(
			'650 XLM'
		);
		expect(screen.getByTestId('fee-tier-progress-label')).toHaveTextContent(
			'3,000 XLM / 5,000 XLM (50%)'
		);

		const progressBar = screen.getByTestId('fee-tier-progress-bar');
		expect(progressBar).toHaveAttribute('role', 'progressbar');
		expect(progressBar).toHaveAttribute('aria-valuenow', '50');
	});

	it('shows current tier threshold, next tier threshold, and volume gap in the tooltip', () => {
		render(<KeyFeeTierIndicator feeTier={ACTIVE_TIER} />);

		const chip = screen.getByTestId('fee-tier-chip');
		fireEvent.mouseEnter(chip.parentElement!);

		expect(chip.parentElement).toHaveAttribute('aria-describedby');
		expect(screen.getByTestId('fee-tier-current-threshold')).toHaveTextContent(
			'1,000 XLM'
		);
		expect(screen.getByTestId('fee-tier-next-threshold')).toHaveTextContent(
			'5,000 XLM'
		);
		expect(screen.getByTestId('fee-tier-volume-gap')).toHaveTextContent(
			'2,000 XLM'
		);
	});

	it('renders max tier reached state when no next tier exists', () => {
		render(<KeyFeeTierIndicator feeTier={MAX_TIER} />);

		expect(screen.getByTestId('fee-tier-rate')).toHaveTextContent('0.5%');
		expect(screen.getByTestId('fee-tier-max-tier-badge')).toHaveTextContent(
			'Max tier reached'
		);
		expect(screen.getByTestId('fee-tier-progress-bar')).toHaveAttribute(
			'aria-valuenow',
			'100'
		);
		expect(screen.getByTestId('fee-tier-max-reached')).toHaveTextContent(
			'Max tier reached'
		);
		expect(
			screen.queryByTestId('fee-tier-next-threshold')
		).not.toBeInTheDocument();
		expect(screen.queryByTestId('fee-tier-volume-gap')).not.toBeInTheDocument();
	});
});
