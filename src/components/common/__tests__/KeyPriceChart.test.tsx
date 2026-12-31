import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KeyPriceChart } from '../KeyPriceChart';
import * as service from '@/services/keyPriceHistory.service';

vi.mock('recharts', () => ({
	ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
		<div data-testid="responsive-container">{children}</div>
	),
	ComposedChart: ({ children }: { children: React.ReactNode }) => (
		<div data-testid="composed-chart">{children}</div>
	),
	BarChart: ({ children }: { children: React.ReactNode }) => (
		<div data-testid="bar-chart">{children}</div>
	),
	Line: ({ name, hide }: { name: string; hide?: boolean }) => (
		<div data-testid={`line-${name}`} data-hidden={String(Boolean(hide))} />
	),
	Bar: ({ name }: { name: string }) => <div data-testid={`bar-${name}`} />,
	XAxis: () => null,
	YAxis: () => null,
	Tooltip: () => null,
	CartesianGrid: () => null,
}));

const MOCK_POINTS: service.PriceHistoryPoint[] = [
	{
		timestamp: '2026-12-20T10:00:00Z',
		open: 1.0,
		high: 1.2,
		low: 0.9,
		close: 1.1,
		volume: 500,
		twap: 1.05,
	},
	{
		timestamp: '2026-12-20T11:00:00Z',
		open: 1.1,
		high: 1.3,
		low: 1.0,
		close: 1.25,
		volume: 750,
		twap: 1.15,
	},
];

describe('KeyPriceChart', () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	it('shows loading skeleton while fetching and renders price + volume charts', async () => {
		const spy = vi
			.spyOn(service, 'fetchKeyPriceHistory')
			.mockResolvedValue({
				keyId: 'key-1',
				range: '24H',
				points: MOCK_POINTS,
			});

		render(<KeyPriceChart keyId="key-1" />);
		expect(screen.getByTestId('key-price-chart-skeleton')).toBeTruthy();

		await waitFor(() => {
			expect(screen.getByTestId('composed-chart')).toBeTruthy();
		});
		expect(screen.getByTestId('bar-chart')).toBeTruthy();
		expect(spy).toHaveBeenCalledWith('key-1', '24H', expect.any(AbortSignal));
	});

	it('toggles TWAP overlay without re-fetching and switches ranges and modes', async () => {
		const spy = vi
			.spyOn(service, 'fetchKeyPriceHistory')
			.mockResolvedValue({
				keyId: 'key-1',
				range: '24H',
				points: MOCK_POINTS,
			});

		render(<KeyPriceChart keyId="key-1" />);
		await waitFor(() => {
			expect(screen.getByTestId('line-TWAP')).toBeTruthy();
		});

		const twapCheckbox = screen.getByLabelText('TWAP overlay');
		fireEvent.click(twapCheckbox);
		expect(screen.getByTestId('line-TWAP').getAttribute('data-hidden')).toBe('true');
		expect(spy).toHaveBeenCalledTimes(1);

		fireEvent.click(screen.getByRole('button', { name: 'Candlestick' }));
		expect(screen.getByTestId('bar-Price (Low-High)')).toBeTruthy();

		for (const r of ['1H', '7D', '30D', 'All'] as const) {
			fireEvent.click(screen.getByRole('button', { name: r }));
			await waitFor(() => {
				expect(spy).toHaveBeenCalledWith('key-1', r, expect.any(AbortSignal));
			});
		}
	});
});
