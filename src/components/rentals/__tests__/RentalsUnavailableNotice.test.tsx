import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import RentalsUnavailableNotice from '../RentalsUnavailableNotice';
describe('RentalsUnavailableNotice', () => {
	it('announces rentals are not live yet', () => {
		render(<RentalsUnavailableNotice />);
		const notice = screen.getByTestId('rentals-unavailable');
		expect(notice).toHaveAttribute('role', 'status');
		expect(notice).toHaveTextContent(/key rentals are not live/i);
	});
	it('applies a custom class name', () => {
		render(<RentalsUnavailableNotice className="custom-notice" />);
		expect(screen.getByTestId('rentals-unavailable')).toHaveClass(
			'custom-notice'
		);
	});
});
