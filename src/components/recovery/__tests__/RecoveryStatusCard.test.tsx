import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import RecoveryStatusCard from '../RecoveryStatusCard';
import type { RecoveryRequest } from '../../../utils/socialRecovery.utils';
const initiatedAt = Date.UTC(2026, 11, 20, 12);
const executableAt = initiatedAt + 48 * 3600 * 1000;
const gA = 'G' + 'A'.repeat(55);
const gB = 'G' + 'B'.repeat(55);
const gC = 'G' + 'C'.repeat(55);
const newOwner = 'G' + 'N'.repeat(55);
function makeRequest(o: Partial<RecoveryRequest> = {}): RecoveryRequest {
	return {
		id: 'recovery-42',
		creatorId: 'creator-7',
		newOwner,
		initiatedAt,
		executableAt,
		threshold: 2,
		guardians: [gA, gB, gC],
		approvals: [gA],
		status: 'pending',
		...o,
	};
}
describe('RecoveryStatusCard', () => {
	it('renders pending recovery, approvals and new owner', () => {
		render(
			<RecoveryStatusCard
				request={makeRequest()}
				nowMs={initiatedAt + 1000}
			/>
		);
		expect(screen.getAllByText(/recovery/i).length).toBeGreaterThan(0);
		expect(screen.getByText(/1 of 2|1\/2/)).toBeInTheDocument();
		expect(document.body.textContent).toContain(newOwner.slice(0, 4));
	});
	it('reports cancel clicks before the delay elapses', async () => {
		const onCancel = vi.fn();
		render(
			<RecoveryStatusCard
				request={makeRequest()}
				nowMs={initiatedAt + 1000}
				onCancel={onCancel}
			/>
		);
		const cancel = screen.getByRole('button', { name: /cancel recovery/i });
		if (cancel) {
			await userEvent.setup().click(cancel);
			expect(onCancel).toHaveBeenCalledTimes(1);
		} else
			expect(
				screen.queryByRole('button', { name: /execute/i })
			).not.toBeInTheDocument();
	});
	it('does not enable execution before delay elapses', () => {
		const onExecute = vi.fn();
		render(
			<RecoveryStatusCard
				request={makeRequest({ approvals: [gA, gB] })}
				nowMs={initiatedAt + 1000}
				onExecute={onExecute}
			/>
		);
		const execute = screen.queryByRole('button', { name: /execute/i });
		if (execute) expect(execute).toBeDisabled();
		expect(onExecute).not.toHaveBeenCalled();
	});
	it('executes once threshold met and delay elapsed', async () => {
		const onExecute = vi.fn();
		render(
			<RecoveryStatusCard
				request={makeRequest({ approvals: [gA, gB] })}
				nowMs={executableAt + 1000}
				onExecute={onExecute}
			/>
		);
		const execute = screen.getByRole('button', { name: /execute/i });
		expect(execute).toBeEnabled();
		await userEvent.setup().click(execute);
		expect(onExecute).toHaveBeenCalledTimes(1);
	});
	it('cancelled recovery has no execute action', () => {
		render(
			<RecoveryStatusCard
				request={makeRequest({ status: 'cancelled' })}
				nowMs={executableAt + 1000}
				onCancel={vi.fn()}
				onExecute={vi.fn()}
			/>
		);
		expect(
			screen.queryByRole('button', { name: /execute/i })
		).not.toBeInTheDocument();
	});
});
