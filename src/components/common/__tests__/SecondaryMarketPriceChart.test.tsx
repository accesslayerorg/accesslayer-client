import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SecondaryMarketPriceChart from '../SecondaryMarketPriceChart';

const data = [{ timestamp: Date.UTC(2026, 8, 1), price: 2.5, volume: 4 }];

describe('SecondaryMarketPriceChart', () => {
	it('shows a named loading state', () => {
		render(<SecondaryMarketPriceChart isLoading onRangeChange={vi.fn()} />);

		expect(
			screen.getByRole('status', {
				name: 'Loading secondary market price history',
			})
		).toBeInTheDocument();
	});

	it('shows the empty state when there are no trades', () => {
		render(
			<SecondaryMarketPriceChart isLoading={false} onRangeChange={vi.fn()} />
		);

		expect(
			screen.getByText('No secondary market trades yet')
		).toBeInTheDocument();
	});

	it('renders the series under a labelled region', () => {
		render(
			<SecondaryMarketPriceChart
				data={data}
				isLoading={false}
				onRangeChange={vi.fn()}
			/>
		);

		expect(
			screen.getByRole('region', { name: 'Secondary market price' })
		).toBeInTheDocument();
		expect(screen.getByTestId('secondary-market-series')).toBeInTheDocument();
	});

	it('selects a range and reports it', async () => {
		const user = userEvent.setup();
		const onRangeChange = vi.fn();
		render(
			<SecondaryMarketPriceChart
				data={data}
				isLoading={false}
				onRangeChange={onRangeChange}
			/>
		);

		await user.click(screen.getByRole('button', { name: 'All Time' }));

		expect(onRangeChange).toHaveBeenCalledWith('all');
		expect(screen.getByRole('button', { name: 'All Time' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(screen.getByRole('button', { name: '7D' })).toHaveAttribute(
			'aria-pressed',
			'false'
		);
	});
});
