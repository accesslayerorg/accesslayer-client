import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MergeProposalCountdown from '../MergeProposalCountdown';

describe('MergeProposalCountdown', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-10-01T12:00:00.000Z'));
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('renders remaining time, ticks down each second, and calls onExpire at the deadline boundary', () => {
		const onExpire = vi.fn();
		render(
			<MergeProposalCountdown
				votingDeadline="2026-10-01T12:00:03.000Z"
				onExpire={onExpire}
			/>
		);

		expect(
			screen.getByRole('status', { name: 'Voting closes in 03s' })
		).toBeInTheDocument();
		expect(onExpire).not.toHaveBeenCalled();

		act(() => {
			vi.advanceTimersByTime(2000);
		});
		expect(
			screen.getByRole('status', { name: 'Voting closes in 01s' })
		).toBeInTheDocument();

		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(onExpire).toHaveBeenCalledTimes(1);
		expect(screen.queryByRole('status')).not.toBeInTheDocument();
	});

	it('renders nothing and immediately fires onExpire when deadline is already past or invalid', () => {
		const onExpire = vi.fn();
		const { container } = render(
			<MergeProposalCountdown
				votingDeadline="2026-10-01T11:59:59.000Z"
				onExpire={onExpire}
			/>
		);

		expect(container).toBeEmptyDOMElement();
		expect(onExpire).toHaveBeenCalledTimes(1);
	});
});
