import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import RecoveryRiskNotice from '../RecoveryRiskNotice';
const delayMs = 48 * 3600 * 1000;
describe('RecoveryRiskNotice', () => {
	it('explains guardian threshold and delay risks', () => {
		render(
			<RecoveryRiskNotice
				threshold={2}
				guardianCount={3}
				delayMs={delayMs}
				acknowledged={false}
				onAcknowledgedChange={vi.fn()}
			/>
		);
		expect(document.body.textContent).toMatch(/guardian/i);
		expect(document.body.textContent).toMatch(/2/);
		expect(document.body.textContent).toMatch(/48|2 days/i);
		expect(screen.getByRole('checkbox')).not.toBeChecked();
	});
	it('reports acknowledgement changes via the checkbox', async () => {
		const onChange = vi.fn();
		render(
			<RecoveryRiskNotice
				threshold={2}
				guardianCount={3}
				delayMs={delayMs}
				acknowledged={false}
				onAcknowledgedChange={onChange}
			/>
		);
		await userEvent.setup().click(screen.getByRole('checkbox'));
		expect(onChange).toHaveBeenCalledWith(true);
	});
	it('reflects an acknowledged state and can unacknowledge', async () => {
		const onChange = vi.fn();
		render(
			<RecoveryRiskNotice
				threshold={3}
				guardianCount={5}
				delayMs={delayMs}
				acknowledged
				onAcknowledgedChange={onChange}
			/>
		);
		const box = screen.getByRole('checkbox');
		expect(box).toBeChecked();
		await userEvent.setup().click(box);
		expect(onChange).toHaveBeenCalledWith(false);
	});
});
