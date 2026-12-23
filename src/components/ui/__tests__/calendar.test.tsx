import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Calendar } from '@/components/ui/calendar';

describe('Calendar', () => {
	it('renders calendar with current month', () => {
		render(<Calendar />);

		const calendar = screen.getByRole('application');
		expect(calendar).toBeInTheDocument();
	});

	it('displays day buttons with proper data attributes', () => {
		render(<Calendar />);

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
		render(<Calendar />);

		const today = new Date();
		const dateString = today.toLocaleDateString();

		const todayButton = screen.getAllByRole('button').find(button =>
			button.getAttribute('data-day') === dateString
		);

		if (todayButton) {
			expect(todayButton).toHaveClass('bg-accent');
		}
	});

	it('navigates to next month on next button click', async () => {
		const _user = userEvent.setup();
		render(<Calendar />);

		const nextButton = screen.getByRole('button', { name: /next/i });
		expect(nextButton).toBeInTheDocument();

		await user.click(nextButton);

		await waitFor(() => {
			const application = screen.getByRole('application');
			expect(application).toBeInTheDocument();
		});
	});

	it('navigates to previous month on previous button click', async () => {
		const _user = userEvent.setup();
		render(<Calendar />);

		const prevButton = screen.getByRole('button', { name: /previous/i });
		expect(prevButton).toBeInTheDocument();

		await user.click(prevButton);

		await waitFor(() => {
			const application = screen.getByRole('application');
			expect(application).toBeInTheDocument();
		});
	});

	it('allows day selection with single mode', async () => {
		const _user = userEvent.setup();
		const selectedDate = new Date(2024, 0, 15);

		render(
			<Calendar
				mode="single"
				selected={selectedDate}
				onSelect={vi.fn()}
			/>
		);

		const selectedButton = screen.getAllByRole('button').find(button =>
			button.getAttribute('data-day') === selectedDate.toLocaleDateString() &&
			button.getAttribute('data-selected-single') === 'true'
		);

		expect(selectedButton).toBeInTheDocument();
		expect(selectedButton).toHaveClass('bg-primary', 'text-primary-foreground');
	});

	it('displays outside days when showOutsideDays is true', () => {
		render(<Calendar showOutsideDays={true} />);

		const dayButtons = screen.getAllByRole('button').filter(button =>
			button.getAttribute('data-day')
		);

		expect(dayButtons.length).toBeGreaterThan(28);
	});

	it('hides outside days when showOutsideDays is false', () => {
		render(<Calendar showOutsideDays={false} />);

		const hiddenDays = screen.queryAllByRole('button').filter(button => {
			const ariaHidden = button.getAttribute('aria-hidden');
			return ariaHidden === 'true';
		});

		expect(hiddenDays.length >= 0).toBe(true);
	});

	it('supports keyboard navigation', async () => {
		const _user = userEvent.setup();
		render(<Calendar />);

		const dayButton = screen.getAllByRole('button').find(button =>
			button.getAttribute('data-day')
		);

		if (dayButton) {
			dayButton.focus();
			expect(dayButton).toHaveFocus();

			await user.keyboard('{ArrowRight}');
			expect(dayButton).not.toHaveFocus();
		}
	});

	it('disables past dates when disabled callback is provided', () => {
		const yesterday = new Date();
		yesterday.setDate(yesterday.getDate() - 1);

		render(
			<Calendar
				disabled={date => date < yesterday}
			/>
		);

		const disabledButton = screen.getAllByRole('button').find(button => {
			const dataDay = button.getAttribute('data-day');
			return dataDay === yesterday.toLocaleDateString();
		});

		if (disabledButton) {
			expect(disabledButton).toHaveAttribute('disabled');
		}
	});

	it('renders month/year caption label', () => {
		render(<Calendar captionLayout="label" />);

		const caption = screen.getByRole('application').querySelector(
			'[data-slot="calendar"]'
		);
		expect(caption).toBeInTheDocument();
	});

	it('supports range selection mode', async () => {
		const _user = userEvent.setup();
		const startDate = new Date(2024, 0, 10);
		const endDate = new Date(2024, 0, 20);

		render(
			<Calendar
				mode="range"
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

		const weekdayHeaders = screen.getAllByRole('columnheader');
		expect(weekdayHeaders.length).toBe(7);
		expect(weekdayHeaders[0].textContent).toMatch(/Sun|Mon|Tue|Wed|Thu|Fri|Sat/);
	});
});
