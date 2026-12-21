import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AccessibleChart from '../AccessibleChart';

const rows = [
	{ day: 'Sep 1', value: 10 },
	{ day: 'Sep 2', value: 20 },
];

function renderChart(tableData = rows) {
	render(
		<AccessibleChart
			title="Price History"
			summary="Trending up."
			tableHeaders={['Date', 'Price']}
			tableData={tableData}
			getRowValues={row => [String(row.day), String(row.value)]}
		>
			<span>plot</span>
		</AccessibleChart>
	);
}

describe('AccessibleChart', () => {
	it('names the chart and describes it with the summary', () => {
		renderChart();

		expect(
			screen.getByRole('img', { name: 'Price History' })
		).toHaveAccessibleDescription('Trending up.');
	});

	it('offers no table view without data', () => {
		renderChart([]);

		expect(screen.queryByRole('button')).not.toBeInTheDocument();
	});

	it('shows and hides the data table', async () => {
		const user = userEvent.setup();
		renderChart();
		expect(screen.queryByRole('table')).not.toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: 'View as table' }));

		expect(
			screen.getByRole('table', { name: 'Price History data table' })
		).toBeInTheDocument();
		expect(screen.getByRole('cell', { name: 'Sep 2' })).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: 'Hide table view' }));

		expect(screen.queryByRole('table')).not.toBeInTheDocument();
	});

	it('moves through rows with the arrow keys and stops at the ends', async () => {
		const user = userEvent.setup();
		renderChart();
		await user.click(screen.getByRole('button', { name: 'View as table' }));
		const [, first, second] = screen.getAllByRole('row');
		expect(first).toHaveFocus();

		await user.keyboard('{ArrowDown}{ArrowDown}');
		expect(second).toHaveFocus();
		expect(screen.getByText('Date: Sep 2, Price: 20')).toBeInTheDocument();

		await user.keyboard('{ArrowUp}{ArrowUp}');
		expect(first).toHaveFocus();
	});
});
