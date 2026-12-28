import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PendingRecoveryBanner from '../PendingRecoveryBanner';
import type { RecoveryRequest } from '../../../utils/socialRecovery.utils';
const initiatedAt = Date.UTC(2026, 11, 20, 12);
const executableAt = initiatedAt + 48 * 3600 * 1000;
const gA = 'G' + 'A'.repeat(55);
const gB = 'G' + 'B'.repeat(55);
function makeRequest(o: Partial<RecoveryRequest> = {}): RecoveryRequest {
	return {
		id: 'r1',
		creatorId: 'creator-7',
		newOwner: 'G' + 'N'.repeat(55),
		initiatedAt,
		executableAt,
		threshold: 2,
		guardians: [gA, gB],
		approvals: [gA],
		status: 'pending',
		...o,
	};
}
describe('PendingRecoveryBanner', () => {
	it('warns about a pending recovery before it can execute', () => {
		render(
			<PendingRecoveryBanner
				request={makeRequest()}
				nowMs={initiatedAt + 1000}
			/>
		);
		expect(screen.getAllByText(/recovery/i).length).toBeGreaterThan(0);
		expect(document.body.textContent).toMatch(/recovery of your account/i);
	});
	it('reflects a recovery ready to execute', () => {
		render(
			<PendingRecoveryBanner
				request={makeRequest({ approvals: [gA, gB] })}
				nowMs={executableAt + 1000}
			/>
		);
		expect(screen.getAllByText(/recovery/i).length).toBeGreaterThan(0);
		expect(document.body.textContent).toMatch(
			/ready|execute|ended|cancel now|2 of 2/i
		);
	});
	it('does not warn for a cancelled recovery', () => {
		const { container } = render(
			<PendingRecoveryBanner
				request={makeRequest({ status: 'cancelled' })}
				nowMs={initiatedAt + 1000}
			/>
		);
		expect(container.textContent ?? '').not.toMatch(/pending recovery/i);
	});
});
