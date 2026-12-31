import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import KeyFeeHistoryChart from '../KeyFeeHistoryChart';
import { cacheManager } from '@/utils/cache.utils';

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

const history = {
	points: [{ timestamp: '2026-09-01T00:00:00Z', feeBps: 250 }],
	currentFeeBps: 250,
	currentBracketLabel: 'Tier 2',
};

const renderChart = () =>
	renderWithClient(<KeyFeeHistoryChart keyId="key-1" />);

describe('KeyFeeHistoryChart', () => {
	beforeEach(() => {
		get.mockReset();
		cacheManager.invalidateAll();
		get.mockResolvedValue({ data: { data: history } });
	});

	it('labels the current fee and bracket', async () => {
		renderChart();

		expect(
			await screen.findByLabelText('Current fee: 2.50% — Tier 2')
		).toBeInTheDocument();
		expect(
			screen.getByRole('region', { name: 'Fee History' })
		).toBeInTheDocument();
	});

	it('shows loading while the request is in flight', () => {
		get.mockReturnValue(new Promise(() => {}));
		renderChart();

		expect(screen.getByLabelText('Loading fee history')).toBeInTheDocument();
	});

	it('shows the empty state without points', async () => {
		get.mockResolvedValue({
			data: { data: { points: [], currentFeeBps: 0 } },
		});
		renderChart();

		expect(
			await screen.findByText('No fee history for this period.')
		).toBeInTheDocument();
	});

	it('retries after a failed request', async () => {
		const user = userEvent.setup();
		get.mockRejectedValueOnce(new Error('down'));
		renderChart();

		await user.click(await screen.findByRole('button', { name: 'Retry' }));

		expect(
			await screen.findByLabelText('Current fee: 2.50% — Tier 2')
		).toBeInTheDocument();
	});

	it('requests the chosen range', async () => {
		const user = userEvent.setup();
		renderChart();

		await user.click(screen.getByRole('button', { name: 'All' }));

		expect(get).toHaveBeenLastCalledWith('/keys/key-1/fee/history', {
			params: { range: 'all' },
		});
	});
});
