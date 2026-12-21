import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import PriceTickerBar from '@/components/ticker/PriceTickerBar';
import { useTickerSettings } from '@/hooks/useTickerSettings';
import type { UseTickerDataResult } from '@/hooks/useTickerData';

const tickerState = vi.hoisted(() => ({
	data: {
		items: [
			{
				id: 'a',
				symbol: 'ALPHA',
				name: 'Alpha',
				price: 1.5,
				change24h: 2.5,
				origin: 'watchlist',
			},
			{
				id: 'b',
				symbol: 'BETA',
				name: 'Beta',
				price: 3,
				change24h: -1,
				origin: 'trending',
			},
		],
		source: 'both',
		isLoading: false,
		isStale: false,
		lastUpdatedAt: 1,
	} as UseTickerDataResult,
	reducedMotion: false,
}));

vi.mock('@/hooks/useTickerData', () => ({
	useTickerData: () => tickerState.data,
}));

vi.mock('@/hooks/useReducedMotion', () => ({
	useReducedMotion: () => tickerState.reducedMotion,
}));

function renderBar() {
	return render(
		<MemoryRouter>
			<PriceTickerBar />
		</MemoryRouter>
	);
}

describe('PriceTickerBar (#1483)', () => {
	beforeEach(() => {
		tickerState.reducedMotion = false;
		tickerState.data = { ...tickerState.data, isStale: false };
		useTickerSettings.setState({ hidden: false, source: 'both' });
	});

	it('renders prices with an arrow and sign for each change', () => {
		renderBar();
		const alpha = screen.getByTestId('ticker-item-a');
		expect(alpha).toHaveTextContent('ALPHA');
		expect(alpha).toHaveTextContent('+2.50%');
		expect(screen.getByTestId('ticker-item-b')).toHaveTextContent(
			'\u22121.00%'
		);
	});

	it('pauses on hover and resumes when the pointer leaves', () => {
		renderBar();
		const track = screen.getByTestId('price-ticker-track');
		expect(track).toHaveStyle({ animationPlayState: 'running' });
		fireEvent.mouseEnter(screen.getByTestId('price-ticker-viewport'));
		expect(track).toHaveStyle({ animationPlayState: 'paused' });
		fireEvent.mouseLeave(screen.getByTestId('price-ticker-viewport'));
		expect(track).toHaveStyle({ animationPlayState: 'running' });
	});

	it('pauses while an item has keyboard focus', () => {
		renderBar();
		const track = screen.getByTestId('price-ticker-track');
		fireEvent.focus(screen.getAllByRole('link')[0]);
		expect(track).toHaveStyle({ animationPlayState: 'paused' });
	});

	it('toggles scrolling with the Pause button', () => {
		renderBar();
		const track = screen.getByTestId('price-ticker-track');
		const button = screen.getByRole('button', { name: 'Pause price ticker' });
		fireEvent.click(button);
		expect(track).toHaveStyle({ animationPlayState: 'paused' });
		expect(button).toHaveAttribute('aria-pressed', 'true');
		fireEvent.click(
			screen.getByRole('button', { name: 'Resume price ticker' })
		);
		expect(track).toHaveStyle({ animationPlayState: 'running' });
	});

	it('renders a static, manually scrollable list with reduced motion', () => {
		tickerState.reducedMotion = true;
		renderBar();
		expect(screen.getByTestId('price-ticker-track')).not.toHaveAttribute(
			'data-animated'
		);
		expect(screen.getByTestId('price-ticker-viewport')).toHaveClass(
			'overflow-x-auto'
		);
		expect(
			screen.queryByTestId('price-ticker-pause')
		).not.toBeInTheDocument();
	});

	it('marks values as stale after a failed refresh', () => {
		tickerState.data = { ...tickerState.data, isStale: true };
		renderBar();
		expect(screen.getByTestId('price-ticker-stale')).toBeInTheDocument();
		expect(screen.getByTestId('ticker-item-a')).toBeInTheDocument();
	});

	it('hides itself and remembers the choice', () => {
		renderBar();
		fireEvent.click(screen.getByTestId('price-ticker-hide'));
		expect(screen.queryByTestId('price-ticker-bar')).not.toBeInTheDocument();
		expect(useTickerSettings.getState().hidden).toBe(true);
	});
});
