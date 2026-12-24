import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import QuorumSettingsPanel from '../QuorumSettingsPanel';

describe('QuorumSettingsPanel', () => {
	it('defaults to 10% (1,000 bps) when no stored quorumBps is provided and submits updated bps', async () => {
		const user = userEvent.setup();
		const onSubmit = vi.fn();

		render(<QuorumSettingsPanel onSubmit={onSubmit} />);

		const slider = screen.getByLabelText('Quorum threshold (%)');
		expect(slider).toHaveValue('10');
		expect(screen.getByText('10%')).toBeInTheDocument();

		fireEvent.change(slider, { target: { value: '25' } });
		expect(screen.getByText('25%')).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: 'Save quorum' }));
		expect(onSubmit).toHaveBeenCalledTimes(1);
		expect(onSubmit).toHaveBeenCalledWith(2500);
	});

	it('disables Save quorum when unchanged or submitting and clamps out-of-range stored values', () => {
		const onSubmit = vi.fn();
		const { rerender } = render(
			<QuorumSettingsPanel quorumBps={3000} onSubmit={onSubmit} />
		);

		expect(screen.getByLabelText('Quorum threshold (%)')).toHaveValue('30');
		expect(
			screen.getByRole('button', { name: 'Save quorum' })
		).toBeDisabled();

		rerender(
			<QuorumSettingsPanel
				quorumBps={9500}
				onSubmit={onSubmit}
				isSubmitting
			/>
		);

		expect(screen.getByLabelText('Quorum threshold (%)')).toHaveValue('50');
		expect(screen.getByLabelText('Quorum threshold (%)')).toBeDisabled();
		expect(
			screen.getByRole('button', { name: 'Submitting…' })
		).toBeDisabled();
	});
});
