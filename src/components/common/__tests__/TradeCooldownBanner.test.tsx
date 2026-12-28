import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TradeCooldownBanner from '../TradeCooldownBanner';

describe('TradeCooldownBanner (#1653)', () => {
	it('shows the remaining time as MM:SS with the cooldown reason', () => {
		render(
			<TradeCooldownBanner
				remainingSeconds={125}
				cooldownDurationSeconds={300}
			/>
		);

		expect(screen.getByTestId('trade-cooldown-banner')).toBeInTheDocument();
		expect(
			screen.getByTestId('trade-cooldown-banner-clock')
		).toHaveTextContent('02:05');
		expect(screen.getByRole('status')).toHaveTextContent(
			'Trade cooldown active. Buying and selling are paused.'
		);
		expect(
			screen.getByTestId('trade-cooldown-banner-reason')
		).toHaveTextContent(
			'You can trade this key again in 2m 05s. This key enforces a 5m 00s cooldown between trades, set by the creator.'
		);
	});

	it('switches to H:MM:SS for cooldowns of an hour or more', () => {
		render(<TradeCooldownBanner remainingSeconds={3725} />);
		expect(
			screen.getByTestId('trade-cooldown-banner-clock')
		).toHaveTextContent('1:02:05');
	});

	it('keeps the ticking clock out of the live region', () => {
		render(<TradeCooldownBanner remainingSeconds={42} />);
		expect(screen.getByRole('status')).not.toHaveTextContent('00:42');
	});

	it('renders nothing once the cooldown has elapsed', () => {
		const { container } = render(
			<TradeCooldownBanner remainingSeconds={0} />
		);
		expect(container).toBeEmptyDOMElement();
	});
});
