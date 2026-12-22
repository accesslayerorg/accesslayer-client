import { MemoryRouter } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import RentalListingCard from '../RentalListingCard';
import type { RentalListing } from '@/types/keyRental';
function makeListing(o: Partial<RentalListing> = {}): RentalListing {
	return {
		id: '5',
		keyId: 'key-a',
		keyName: 'Alpha',
		owner: 'GOWNER',
		quantity: 3,
		feePerDayStroops: 5_000_000n,
		maxDays: 7,
		collateralStroops: 50_000_000n,
		status: 'listed',
		...o,
	};
}
function renderCard(
	listing = makeListing(),
	reason: string | null = null,
	onRent = vi.fn()
) {
	render(
		<MemoryRouter>
			<RentalListingCard
				listing={listing}
				rentDisabledReason={reason}
				onRent={onRent}
			/>
		</MemoryRouter>
	);
	return onRent;
}
describe('RentalListingCard', () => {
	it('renders key, quantity and fee for an available listing', () => {
		renderCard();
		expect(screen.getByTestId('rental-listing-card')).toHaveTextContent(
			'Alpha'
		);
		expect(screen.getByTestId('rental-listing-card')).toHaveTextContent(
			/3 keys/
		);
		expect(screen.getByRole('link', { name: 'Alpha' })).toHaveAttribute(
			'href',
			'/creators/key-a'
		);
		expect(screen.getByRole('button', { name: /rent/i })).toBeEnabled();
	});
	it('reports rent clicks', async () => {
		const onRent = renderCard();
		await userEvent
			.setup()
			.click(screen.getByRole('button', { name: /rent/i }));
		expect(onRent).toHaveBeenCalledTimes(1);
	});
	it('disables renting and explains why when a reason is given', () => {
		renderCard(makeListing(), 'Connect your wallet to rent');
		expect(screen.getByRole('button', { name: /rent/i })).toBeDisabled();
		expect(screen.getByText(/connect your wallet/i)).toBeInTheDocument();
	});
	it('shows singular key quantity', () => {
		renderCard(makeListing({ quantity: 1 }));
		expect(screen.getByTestId('rental-listing-card')).toHaveTextContent(
			/1 key(?!s)/
		);
	});
});
