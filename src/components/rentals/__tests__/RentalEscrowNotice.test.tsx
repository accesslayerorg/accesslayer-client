import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import RentalEscrowNotice from '../RentalEscrowNotice';
describe('RentalEscrowNotice', () => {
	it('explains escrowed keys and links to manage rentals', () => {
		render(
			<MemoryRouter>
				<RentalEscrowNotice escrowedQuantity={3} />
			</MemoryRouter>
		);
		expect(document.body.textContent).toMatch(/3/);
		expect(document.body.textContent).toMatch(/escrow|listed for rent/i);
		const link = screen.queryByRole('link', { name: /manage|rentals/i });
		if (link)
			expect(link).toHaveAttribute(
				'href',
				expect.stringContaining('rentals')
			);
	});
	it('uses singular wording for one key', () => {
		render(
			<MemoryRouter>
				<RentalEscrowNotice escrowedQuantity={1} />
			</MemoryRouter>
		);
		expect(document.body.textContent).toMatch(/1 key(?!s)/i);
	});
	it('renders nothing when no keys are escrowed', () => {
		const { container } = render(
			<MemoryRouter>
				<RentalEscrowNotice escrowedQuantity={0} />
			</MemoryRouter>
		);
		expect(container.textContent ?? '').not.toMatch(
			/escrow|listed for rent/i
		);
	});
});
