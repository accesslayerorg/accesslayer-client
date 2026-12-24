import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	getItem: vi.fn(),
	setItem: vi.fn(),
	removeItem: vi.fn(),
	toastMessage: vi.fn(),
}));

vi.mock('@/lib/storage', () => ({
	safeLocalStorage: {
		getItem: mocks.getItem,
		setItem: mocks.setItem,
		removeItem: mocks.removeItem,
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		message: mocks.toastMessage,
		success: vi.fn(),
		error: vi.fn(),
	},
}));

import ProposalExecutionCountdown from '../ProposalExecutionCountdown';

describe('ProposalExecutionCountdown', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-10-01T12:00:00.000Z'));
		mocks.getItem.mockReset().mockReturnValue(null);
		mocks.setItem.mockReset();
		mocks.removeItem.mockReset();
		mocks.toastMessage.mockReset();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('disables Execute Proposal before timelock expiry, fires reminder within 1h, and enables execution at 0', async () => {
		const onExecute = vi.fn().mockResolvedValue(undefined);
		render(
			<ProposalExecutionCountdown
				proposalId="prop-7"
				timelockExpiresAt="2026-10-01T12:30:00.000Z"
				onExecute={onExecute}
			/>
		);

		expect(
			screen.getByRole('region', { name: 'Execution Pending' })
		).toBeInTheDocument();
		const executeButton = screen.getByRole('button', {
			name: 'Execute Proposal',
		});
		expect(executeButton).toBeDisabled();

		const notifyButton = screen.getByRole('button', {
			name: 'Enable reminder for this proposal',
		});
		fireEvent.click(notifyButton);
		expect(mocks.setItem).toHaveBeenCalledWith(
			'proposal_notify_prop-7',
			'true'
		);

		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(mocks.toastMessage).toHaveBeenCalledWith(
			'⏰ Proposal timelock expires in 30 minutes.'
		);

		act(() => {
			vi.advanceTimersByTime(30 * 60 * 1000);
		});
		expect(screen.getByText('Timelock expired')).toBeInTheDocument();
		expect(executeButton).toBeEnabled();

		fireEvent.click(executeButton);
		expect(onExecute).toHaveBeenCalledTimes(1);
	});

	it('shows Executing… disabled state while execution is in progress and survives storage errors', () => {
		mocks.getItem.mockImplementation(() => {
			throw new Error('storage blocked');
		});
		render(
			<ProposalExecutionCountdown
				proposalId="prop-8"
				timelockExpiresAt="2026-10-01T11:00:00.000Z"
				onExecute={vi.fn().mockResolvedValue(undefined)}
				isExecuting
			/>
		);

		expect(screen.getByRole('button', { name: 'Executing…' })).toBeDisabled();
	});
});
