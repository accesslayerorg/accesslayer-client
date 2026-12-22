import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProtocolAnalyticsChart from '../ProtocolAnalyticsChart';
import type { ProtocolHistoryPoint } from '@/services/analytics.service';

const data = [
	{ timestamp: '2026-09-01T12:00:00Z', tvl: 1000, volume: 25 },
	{ timestamp: '2026-09-02T12:00:00Z', tvl: 1500, volume: 40 },
] as ProtocolHistoryPoint[];

function renderChart(
	props: Partial<React.ComponentProps<typeof ProtocolAnalyticsChart>> = {}
) {
	const onIntervalChange = vi.fn();
	render(
		<ProtocolAnalyticsChart
			title="Total value locked"
			dataKey="tvl"
			color="#34d399"
			gradientId="g"
			interval="7d"
			onIntervalChange={onIntervalChange}
			testId="tvl"
			data={data}
			{...props}
		/>
	);
	return onIntervalChange;
}

describe('ProtocolAnalyticsChart', () => {
	it('shows a named loading state', () => {
		renderChart({ isLoading: true });

		expect(
			screen.getByRole('status', { name: 'Loading Total value locked' })
		).toBeInTheDocument();
	});

	it.each([
		['an empty list', []],
		['no data', undefined],
	])('shows the empty state for %s', (_case, points) => {
		renderChart({ data: points });

		expect(
			screen.getByText('No data recorded for this time range yet')
		).toBeInTheDocument();
		expect(screen.queryByRole('img')).not.toBeInTheDocument();
	});

	it('reports the selected range and asks for another', async () => {
		const user = userEvent.setup();
		const onIntervalChange = renderChart();
		expect(screen.getByRole('button', { name: '7D' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);

		await user.click(screen.getByRole('button', { name: '30D' }));

		expect(onIntervalChange).toHaveBeenCalledWith('30d');
	});

	it.each([
		['tvl', 'TVL', /XLM/, /TVL data for 2 points/],
		['volume', 'Volume', /40 XLM/, /Volume data for 2 points/],
	] as const)(
		'plots the %s series with a summary and table',
		async (dataKey, header, cell, summary) => {
			const user = userEvent.setup();
			renderChart({ dataKey });
			expect(screen.getByText(summary)).toBeInTheDocument();

			await user.click(
				screen.getByRole('button', { name: 'View as table' })
			);

			expect(
				screen.getByRole('columnheader', { name: header })
			).toBeInTheDocument();
			expect(screen.getAllByRole('cell', { name: cell })).not.toHaveLength(
				0
			);
		}
	);
});
