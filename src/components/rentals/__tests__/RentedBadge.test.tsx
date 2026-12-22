import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import RentedBadge from '../RentedBadge';
describe('RentedBadge', () => {
	it('shows rented state with time remaining', () => {
		render(<RentedBadge remainingSeconds={2 * 24 * 3600} />);
		expect(screen.getByTestId('rented-badge')).toHaveTextContent(/rented/i);
		expect(screen.getByTestId('rented-badge')).toHaveTextContent(/2|48/);
	});
	it('shows short remaining time', () => {
		render(<RentedBadge remainingSeconds={3600} />);
		expect(screen.getByTestId('rented-badge')).toHaveTextContent(/rented/i);
		expect(screen.getByTestId('rented-badge')).toHaveTextContent(/1|60/);
	});
	it('omits countdown when no rental time remains', () => {
		const { container, rerender } = render(
			<RentedBadge remainingSeconds={0} />
		);
		expect(container.textContent ?? '').not.toMatch(/left/i);
		rerender(<RentedBadge remainingSeconds={null} />);
		expect(container.textContent ?? '').not.toMatch(/left/i);
	});
});
