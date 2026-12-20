import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import CreatorOnboardingForm from '@/components/common/CreatorOnboardingForm';

describe('CreatorOnboardingForm', () => {
	it('announces the current onboarding step and updates it as fields receive focus', () => {
		render(<CreatorOnboardingForm />);

		const progress = screen.getByRole('navigation', {
			name: /creator onboarding progress: step 1 of 4/i,
		});

		expect(
			within(progress).getByRole('listitem', {
				name: /creator name, step 1 of 4, current/i,
			})
		).toHaveAttribute('aria-current', 'step');
		expect(
			within(progress).getByRole('listitem', {
				name: /email, step 2 of 4, upcoming/i,
			})
		).toBeInTheDocument();

		fireEvent.focus(screen.getByRole('textbox', { name: /email/i }));

		expect(
			screen.getByRole('navigation', {
				name: /creator onboarding progress: step 2 of 4/i,
			})
		).toBeInTheDocument();
		expect(
			within(progress).getByRole('listitem', {
				name: /creator name, step 1 of 4, completed/i,
			})
		).toBeInTheDocument();
		expect(
			within(progress).getByRole('listitem', {
				name: /email, step 2 of 4, current/i,
			})
		).toHaveAttribute('aria-current', 'step');
	});

	it('asks before discarding unsaved changes and resets only after confirmation', async () => {
		const confirmSpy = vi.spyOn(window, 'confirm');
		render(<CreatorOnboardingForm initialData={{ name: 'Saved name' }} />);

		const nameInput = screen.getByRole('textbox', { name: /creator name/i });
		fireEvent.change(nameInput, { target: { value: 'Draft name' } });

		fireEvent.click(screen.getByRole('button', { name: 'Discard' }));

		expect(screen.getByTestId('confirm-dialog')).toBeInTheDocument();
		expect(
			screen.getByText(
				/Your unsaved edits will be lost and the form will reset to its last saved values/
			)
		).toBeInTheDocument();
		expect(confirmSpy).not.toHaveBeenCalled();

		fireEvent.click(screen.getByTestId('confirm-dialog-cancel'));

		await waitFor(() => {
			expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument();
		});
		expect(nameInput).toHaveValue('Draft name');

		fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
		fireEvent.click(screen.getByTestId('confirm-dialog-confirm'));

		await waitFor(() => {
			expect(nameInput).toHaveValue('Saved name');
		});
		confirmSpy.mockRestore();
	});
});
