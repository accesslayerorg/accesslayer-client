import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PrecisionModeToggle from '../PrecisionModeToggle';

describe('PrecisionModeToggle (#1624)', () => {
	afterEach(cleanup);

	it.each([
		['compact', 'Compact', 'Full'],
		['full', 'Full', 'Compact'],
	] as const)('marks %s as the selected mode', (mode, selected, other) => {
		render(<PrecisionModeToggle mode={mode} onChange={vi.fn()} />);
		expect(
			screen.getByRole('group', { name: 'Metrics display precision' })
		).toBeInTheDocument();
		expect(screen.getByRole('radio', { name: selected })).toBeChecked();
		expect(screen.getByRole('radio', { name: other })).not.toBeChecked();
	});

	it('switches mode by click and keyboard', async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(<PrecisionModeToggle mode="compact" onChange={onChange} />);
		await user.click(screen.getByRole('radio', { name: 'Full' }));
		expect(onChange).toHaveBeenLastCalledWith('full');

		await user.tab({ shift: true });
		expect(screen.getByRole('radio', { name: 'Compact' })).toHaveFocus();
		await user.keyboard(' ');
		expect(onChange).toHaveBeenLastCalledWith('compact');
	});

	it('explains the modes in a tooltip', () => {
		render(<PrecisionModeToggle mode="compact" onChange={vi.fn()} />);
		expect(screen.getByRole('tooltip', { hidden: true })).toHaveTextContent(
			/abbreviated values.*exact numbers/i
		);
	});
});
