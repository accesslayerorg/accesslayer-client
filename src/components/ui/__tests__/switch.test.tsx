import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Switch } from '@/components/ui/switch';

describe('Switch', () => {
	it('renders as a button with switch role', () => {
		render(
			<Switch checked={false} onCheckedChange={vi.fn()} />
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toBeInTheDocument();
		expect(switchElement.tagName).toBe('BUTTON');
	});

	it('displays checked state with aria-checked', () => {
		render(
			<Switch checked={true} onCheckedChange={vi.fn()} />
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveAttribute('aria-checked', 'true');
	});

	it('displays unchecked state with aria-checked', () => {
		render(
			<Switch checked={false} onCheckedChange={vi.fn()} />
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveAttribute('aria-checked', 'false');
	});

	it('marks checked state with data attribute', () => {
		render(
			<Switch checked={true} onCheckedChange={vi.fn()} />
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveAttribute('data-state', 'checked');
	});

	it('marks unchecked state with data attribute', () => {
		render(
			<Switch checked={false} onCheckedChange={vi.fn()} />
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveAttribute('data-state', 'unchecked');
	});

	it('toggles on click', async () => {
		const user = userEvent.setup();
		const handleChange = vi.fn();

		render(
			<Switch checked={false} onCheckedChange={handleChange} />
		);

		const switchElement = screen.getByRole('switch');
		await user.click(switchElement);

		expect(handleChange).toHaveBeenCalledWith(true);
	});

	it('toggles from true to false on click', async () => {
		const user = userEvent.setup();
		const handleChange = vi.fn();

		render(
			<Switch checked={true} onCheckedChange={handleChange} />
		);

		const switchElement = screen.getByRole('switch');
		await user.click(switchElement);

		expect(handleChange).toHaveBeenCalledWith(false);
	});

	it('toggles with spacebar', async () => {
		const user = userEvent.setup();
		const handleChange = vi.fn();

		render(
			<Switch checked={false} onCheckedChange={handleChange} />
		);

		const switchElement = screen.getByRole('switch');
		switchElement.focus();

		await user.keyboard(' ');

		expect(handleChange).toHaveBeenCalledWith(true);
	});

	it('toggles with enter key', async () => {
		const user = userEvent.setup();
		const handleChange = vi.fn();

		render(
			<Switch checked={false} onCheckedChange={handleChange} />
		);

		const switchElement = screen.getByRole('switch');
		switchElement.focus();

		await user.keyboard('{Enter}');

		expect(handleChange).toHaveBeenCalledWith(true);
	});

	it('respects disabled state', () => {
		render(
			<Switch checked={false} onCheckedChange={vi.fn()} disabled />
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toBeDisabled();
	});

	it('does not toggle when disabled', async () => {
		const user = userEvent.setup();
		const handleChange = vi.fn();

		render(
			<Switch checked={false} onCheckedChange={handleChange} disabled />
		);

		const switchElement = screen.getByRole('switch');
		await user.click(switchElement);

		expect(handleChange).not.toHaveBeenCalled();
	});

	it('marks disabled state with data attribute', () => {
		render(
			<Switch checked={false} onCheckedChange={vi.fn()} disabled />
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveAttribute('disabled');
	});

	it('displays thumb indicator', () => {
		const { container } = render(
			<Switch checked={false} onCheckedChange={vi.fn()} />
		);

		const thumb = container.querySelector('[aria-hidden="true"]');
		expect(thumb).toBeInTheDocument();
		expect(thumb).toHaveClass('rounded-full');
	});

	it('translates thumb on checked state', () => {
		const { container } = render(
			<Switch checked={true} onCheckedChange={vi.fn()} />
		);

		const thumb = container.querySelector('[aria-hidden="true"]');
		expect(thumb).toHaveClass('translate-x-4');
	});

	it('positions thumb at left when unchecked', () => {
		const { container } = render(
			<Switch checked={false} onCheckedChange={vi.fn()} />
		);

		const thumb = container.querySelector('[aria-hidden="true"]');
		expect(thumb).toHaveClass('translate-x-0.5');
	});

	it('provides focus-visible ring styles', () => {
		render(
			<Switch checked={false} onCheckedChange={vi.fn()} />
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveClass('focus-visible:ring-[3px]');
	});

	it('displays with proper background color when checked', () => {
		render(
			<Switch checked={true} onCheckedChange={vi.fn()} />
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveClass('bg-primary');
	});

	it('displays with input background when unchecked', () => {
		render(
			<Switch checked={false} onCheckedChange={vi.fn()} />
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveClass('bg-input');
	});

	it('allows custom className', () => {
		render(
			<Switch
				checked={false}
				onCheckedChange={vi.fn()}
				className="custom-switch"
			/>
		);

		const switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveClass('custom-switch');
	});

	it('handles rapid clicks correctly', async () => {
		const user = userEvent.setup();
		const handleChange = vi.fn();

		function ControlledSwitch() {
			const [checked, setChecked] = useState(false);
			return (
				<Switch
					checked={checked}
					onCheckedChange={next => {
						handleChange(next);
						setChecked(next);
					}}
				/>
			);
		}

		render(<ControlledSwitch />);

		const switchElement = screen.getByRole('switch');

		await user.click(switchElement);
		await user.click(switchElement);
		await user.click(switchElement);

		expect(handleChange).toHaveBeenCalledTimes(3);
		expect(handleChange).toHaveBeenNthCalledWith(1, true);
		expect(handleChange).toHaveBeenNthCalledWith(2, false);
		expect(handleChange).toHaveBeenNthCalledWith(3, true);
	});

	it('provides aria attributes for accessibility', () => {
		const { rerender } = render(
			<Switch
				checked={false}
				onCheckedChange={vi.fn()}
				aria-label="Dark mode"
			/>
		);

		let switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveAttribute('aria-label', 'Dark mode');
		expect(switchElement).toHaveAttribute('aria-checked', 'false');

		rerender(
			<Switch
				checked={true}
				onCheckedChange={vi.fn()}
				aria-label="Dark mode"
			/>
		);

		switchElement = screen.getByRole('switch');
		expect(switchElement).toHaveAttribute('aria-checked', 'true');
	});
});
