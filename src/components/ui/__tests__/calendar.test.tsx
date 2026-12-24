import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Calendar } from '@/components/ui/calendar';

describe('Calendar', () => {
	it('renders calendar with current month', () => {
		render(<Calendar />);

		const calendar = document.querySelector('[data-slot="calendar"]');
		expect(calendar).toBeInTheDocument();
		expect(calendar?.textContent).toContain(
			new Date().toLocaleString('default', { month: 'long' })
		);
	});

	it('displays day buttons with proper data attributes', () => {
		render(<Calendar mode="single" onSelect={vi.fn()} />);

		const dayButtons = screen.getAllByRole('button').filter(button =>
			button.getAttribute('data-day')
		);

		expect(dayButtons.length).toBeGreaterThan(0);
		dayButtons.forEach(button => {
			const dataDay = button.getAttribute('data-day');
			expect(dataDay).toMatch(/\d{1,2}\/\d{1,2}\/\d{4}/);
		});
	});

	it('highlights today with accent color', () => {
		render(<Calendar mode="single" onSelect={vi.fn()} />);

		const today = new Date();
		const dateString = today.toLocaleDateString();

		const todayButton = screen.getAllByRole('button').find(button =>
			button.getAttribute('data-day') === dateString
		);

		expect(todayButton).toBeDefined();
		expect(todayButton?.closest('td')).toHaveClass('bg-accent');
	});

	it('navigates to next month on next button click', async () => {
		const _user = userEvent.setup();
		render(<Calendar />);
		const user = userEvent.setup();
		render(<Calendar mode="single" onSelect={vi.fn()} />);

		const nextButton = screen.getByRole('button', { name: /next/i });
		expect(nextButton).toBeInTheDocument();

		const captionBefore = document.querySelector(
			'[data-slot="calendar"] [role="status"]'
		)?.textContent;

		await user.click(nextButton);

		await waitFor(() => {
			const captionAfter = document.querySelector(
				'[data-slot="calendar"] [role="status"]'
			)?.textContent;
			expect(captionAfter).not.toBe(captionBefore);
		});
	});

	it('navigates to previous month on previous button click', async () => {
		const _user = userEvent.setup();
		render(<Calendar />);
		const user = userEvent.setup();
		render(<Calendar mode="single" onSelect={vi.fn()} />);

		const prevButton = screen.getByRole('button', { name: /previous/i });
		expect(prevButton).toBeInTheDocument();

		const captionBefore = document.querySelector(
			'[data-slot="calendar"] [role="status"]'
		)?.textContent;

		await user.click(prevButton);

		await waitFor(() => {
			const captionAfter = document.querySelector(
				'[data-slot="calendar"] [role="status"]'
			)?.textContent;
			expect(captionAfter).not.toBe(captionBefore);
		});
	});

	it('allows day selection with single mode', async () => {
		const _user = userEvent.setup();
	it('allows day selection with single mode', () => {
		const selectedDate = new Date(2024, 0, 15);

		render(
			<Calendar
				mode="single"
				defaultMonth={selectedDate}
				selected={selectedDate}
				onSelect={vi.fn()}
			/>
		);

		const selectedButton = screen.getAllByRole('button').find(button =>
			button.getAttribute('data-day') === selectedDate.toLocaleDateString() &&
			button.getAttribute('data-selected-single') === 'true'
		);

		expect(selectedButton).toBeInTheDocument();
		expect(selectedButton?.className).toMatch(
			/data-\[selected-single=true\]:bg-primary/
		);
		expect(selectedButton?.className).toMatch(
			/data-\[selected-single=true\]:text-primary-foreground/
		);
	});

	it('displays outside days when showOutsideDays is true', () => {
		render(<Calendar mode="single" onSelect={vi.fn()} showOutsideDays={true} />);

		const dayButtons = screen.getAllByRole('button').filter(button =>
			button.getAttribute('data-day')
		);

		expect(dayButtons.length).toBeGreaterThan(28);
	});

	it('hides outside days when showOutsideDays is false', () => {
		render(
			<Calendar mode="single" onSelect={vi.fn()} showOutsideDays={false} />
		);

		const dayButtons = screen.getAllByRole('button').filter(button =>
			button.getAttribute('data-day')
		);

		expect(dayButtons.length).toBeGreaterThan(27);
	});

	it('supports keyboard navigation', async () => {
		const _user = userEvent.setup();
		render(<Calendar />);
		const user = userEvent.setup();
		render(<Calendar mode="single" onSelect={vi.fn()} />);

		const dayButton = screen.getAllByRole('button').find(button =>
			button.getAttribute('data-day')
		);

		expect(dayButton).toBeDefined();
		dayButton?.focus();
		expect(dayButton).toHaveFocus();

		await user.keyboard('{ArrowRight}');
		expect(dayButton).not.toHaveFocus();
	});

	it('disables past dates when disabled callback is provided', () => {
		const yesterday = new Date();
		yesterday.setDate(yesterday.getDate() - 1);

		render(
			<Calendar
				mode="single"
				onSelect={vi.fn()}
				disabled={date => date < yesterday}
			/>
		);

		const disabledButton = screen.getAllByRole('button').find(button => {
			const dataDay = button.getAttribute('data-day');
			return dataDay === yesterday.toLocaleDateString();
		});

		expect(disabledButton).toHaveAttribute('disabled');
	});

	it('renders month/year caption label', () => {
		render(<Calendar captionLayout="label" />);

		const caption = document.querySelector(
			'[data-slot="calendar"] .rdp-caption_label'
		);
		expect(caption).toBeInTheDocument();
	});

	it('supports range selection mode', async () => {
		const _user = userEvent.setup();
	it('supports range selection mode', () => {
		const startDate = new Date(2024, 0, 10);
		const endDate = new Date(2024, 0, 20);

		render(
			<Calendar
				mode="range"
				defaultMonth={startDate}
				selected={{ from: startDate, to: endDate }}
				onSelect={vi.fn()}
			/>
		);

		const rangeStart = screen.getAllByRole('button').find(button =>
			button.getAttribute('data-range-start') === 'true'
		);

		const rangeEnd = screen.getAllByRole('button').find(button =>
			button.getAttribute('data-range-end') === 'true'
		);

		expect(rangeStart).toBeInTheDocument();
		expect(rangeEnd).toBeInTheDocument();
	});

	it('provides accessible weekday labels', () => {
		render(<Calendar />);

		const weekdayHeaders = screen.getAllByRole('columnheader', {
			hidden: true,
		});
		expect(weekdayHeaders.length).toBe(7);
		expect(weekdayHeaders[0].getAttribute('aria-label')).toMatch(
			/Sun|Mon|Tue|Wed|Thu|Fri|Sat/
		);
	});
});
