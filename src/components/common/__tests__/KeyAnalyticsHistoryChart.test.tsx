import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import KeyAnalyticsHistoryChart from '../KeyAnalyticsHistoryChart';

const get = vi.hoisted(() => vi.fn());

// Mock the network only, so the real hook and service run.
vi.mock('@/services/api.service', () => ({
	BaseApiService: class {
		api = { get };
		handleError(error: unknown) {
			return error;
		}
	},
}));

function renderWithClient(ui: React.ReactElement) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const snapshot = {
	snapshotDate: new Date(Date.now() - 86_400_000).toISOString(),
	priceStroops: 25_000_000,
	volumeStroops: 100_000_000,
	holderCount: 1234,
	marketCapStroops: 500_000_000,
};

const renderChart = () =>
	renderWithClient(<KeyAnalyticsHistoryChart keyId="key-1" />);

describe('KeyAnalyticsHistoryChart', () => {
	beforeEach(() => {
		get.mockReset();
		get.mockResolvedValue({ data: { data: { snapshots: [snapshot] } } });
	});

	it('shows loading while the request is in flight', () => {
		get.mockReturnValue(new Promise(() => {}));
		renderChart();

		expect(screen.getByRole('status')).toBeInTheDocument();
	});

	it('shows an error when the request fails', async () => {
		get.mockRejectedValue(new Error('down'));
		renderChart();

		expect(await screen.findByRole('alert')).toHaveTextContent(
			'load analytics history'
		);
	});

	it.each([
		['an empty list', []],
		['a response without snapshots', {}],
		['only unparseable dates', [{ ...snapshot, snapshotDate: 'nope' }]],
	])('shows the empty state for %s', async (_case, payload) => {
		get.mockResolvedValue({ data: { data: payload } });
		renderChart();

		expect(
			await screen.findByText('No snapshots available for this range yet.')
		).toBeInTheDocument();
	});

	it('switches metric and formats its values', async () => {
		const user = userEvent.setup();
		renderChart();
		expect(
			await screen.findByRole('img', { name: 'Price history: 1 snapshot' })
		).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'View as table' }));
		expect(screen.getByRole('cell', { name: '2.5 XLM' })).toBeInTheDocument();

		await user.click(screen.getByRole('tab', { name: 'Holders' }));

		expect(screen.getByRole('tab', { name: 'Holders' })).toHaveAttribute(
			'aria-selected',
			'true'
		);
		expect(screen.getByRole('cell', { name: '1,234' })).toBeInTheDocument();
	});

	it('requests the chosen date range', async () => {
		const user = userEvent.setup();
		renderChart();

		await user.click(screen.getByRole('button', { name: '7d' }));

		expect(get).toHaveBeenLastCalledWith('/keys/key-1/snapshots', {
			params: { range: '7d' },
		});
	});
});
