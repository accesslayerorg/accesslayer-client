/**
 * Tests for CorrelationMatrix (#1684)
 *
 * Coverage: heatmap rendering, diagonal values, symmetric off-diagonal values,
 * null/n-a formatting, high-correlation highlight ring, screen-reader table,
 * and caption text.
 */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CorrelationMatrix from '@/components/portfolio/CorrelationMatrix';
import type { CorrelationMatrix as CorrelationMatrixData } from '@/utils/portfolioCorrelation.utils';
import { HIGH_CORRELATION_THRESHOLD } from '@/utils/portfolioCorrelation.utils';

const TWO_KEY_MATRIX: CorrelationMatrixData = {
	keyIds: ['key-a', 'key-b'],
	values: [
		[1, 0.65],
		[0.65, 1],
	],
};

const THREE_KEY_MATRIX: CorrelationMatrixData = {
	keyIds: ['k1', 'k2', 'k3'],
	values: [
		[1, 0.9, 0.3],
		[0.9, 1, -0.4],
		[0.3, -0.4, 1],
	],
};

const NULL_VALUE_MATRIX: CorrelationMatrixData = {
	keyIds: ['a', 'b'],
	values: [
		[1, null],
		[null, 1],
	],
};

const names = {
	'key-a': 'Alice Keys',
	'key-b': 'Bob Keys',
	k1: 'Key One',
	k2: 'Key Two',
	k3: 'Key Three',
	a: 'Alpha',
	b: 'Beta',
};

describe('CorrelationMatrix (#1684)', () => {
	it('renders the heatmap region', () => {
		render(<CorrelationMatrix matrix={TWO_KEY_MATRIX} names={names} />);
		expect(screen.getByTestId('correlation-heatmap')).toBeInTheDocument();
	});

	it('renders "1.00" on every diagonal cell in the heatmap', () => {
		const { getByTestId } = render(
			<CorrelationMatrix matrix={TWO_KEY_MATRIX} names={names} />
		);
		const heatmap = getByTestId('correlation-heatmap');
		const cells = Array.from(heatmap.querySelectorAll<HTMLElement>('[class*="rounded-md"]'));
		const diagonalValues = cells
			.map(c => c.textContent?.trim())
			.filter(t => t === '1.00');
		expect(diagonalValues.length).toBe(2);
	});

	it('formats non-null off-diagonal values to two decimal places', () => {
		render(<CorrelationMatrix matrix={TWO_KEY_MATRIX} names={names} />);
		// 0.65 should appear as "0.65"
		const heatmap = screen.getByTestId('correlation-heatmap');
		expect(within(heatmap).getAllByText('0.65').length).toBeGreaterThanOrEqual(1);
	});

	it('displays "n/a" for null correlations in the heatmap', () => {
		render(<CorrelationMatrix matrix={NULL_VALUE_MATRIX} names={names} />);
		const heatmap = screen.getByTestId('correlation-heatmap');
		expect(within(heatmap).getAllByText('n/a').length).toBeGreaterThanOrEqual(1);
	});

	it('marks cells above HIGH_CORRELATION_THRESHOLD with data-high="true"', () => {
		// k1–k2 correlation is 0.9, above the 0.8 threshold.
		const { getByTestId } = render(
			<CorrelationMatrix matrix={THREE_KEY_MATRIX} names={{ k1: 'Key One', k2: 'Key Two', k3: 'Key Three' }} />
		);
		const heatmap = getByTestId('correlation-heatmap');
		const highCells = heatmap.querySelectorAll('[data-high="true"]');
		expect(highCells.length).toBeGreaterThanOrEqual(2); // symmetric pair
	});

	it('does not mark diagonal (self-correlation = 1.0) as high', () => {
		// All diagonal values are 1.0 which is above the threshold, but i===j
		// so they should not be flagged per the component logic.
		const { getByTestId } = render(
			<CorrelationMatrix matrix={TWO_KEY_MATRIX} names={names} />
		);
		const heatmap = getByTestId('correlation-heatmap');
		const highCells = Array.from(
			heatmap.querySelectorAll<HTMLElement>('[data-high="true"]')
		);
		// No data-high flag should exist (0.65 < 0.8 threshold).
		expect(highCells.length).toBe(0);
	});

	it('renders an accessible sr-only table', () => {
		render(<CorrelationMatrix matrix={TWO_KEY_MATRIX} names={names} />);
		const table = screen.getByRole('table');
		expect(table).toBeInTheDocument();
		expect(table.className).toContain('sr-only');
	});

	it('includes a caption describing correlation semantics', () => {
		render(<CorrelationMatrix matrix={TWO_KEY_MATRIX} names={names} />);
		const caption = screen.getByText(/correlation of daily returns/i);
		expect(caption).toBeInTheDocument();
	});

	it('marks highly-correlated cells in the accessible table as "(highly correlated)"', () => {
		render(
			<CorrelationMatrix
				matrix={THREE_KEY_MATRIX}
				names={{ k1: 'Key One', k2: 'Key Two', k3: 'Key Three' }}
			/>
		);
		const table = screen.getByRole('table');
		expect(within(table).getAllByText(/\(highly correlated\)/).length).toBeGreaterThanOrEqual(2);
	});

	it('shows creator names as column and row headers in the accessible table', () => {
		render(<CorrelationMatrix matrix={TWO_KEY_MATRIX} names={names} />);
		const table = screen.getByRole('table');
		// Each name appears as both a column header and a row header.
		expect(within(table).getAllByText('Alice Keys').length).toBeGreaterThanOrEqual(1);
		expect(within(table).getAllByText('Bob Keys').length).toBeGreaterThanOrEqual(1);
	});

	it('hides the heatmap grid from assistive technology with aria-hidden', () => {
		render(<CorrelationMatrix matrix={TWO_KEY_MATRIX} names={names} />);
		const heatmap = screen.getByTestId('correlation-heatmap');
		expect(heatmap).toHaveAttribute('aria-hidden', 'true');
	});
});
