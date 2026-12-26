import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Stepper from '../Stepper';

const steps = ['Details', 'Pricing', 'Review'];

describe('Stepper (#1624)', () => {
	afterEach(cleanup);

	it('announces progress and the status of each step', () => {
		render(<Stepper currentStep={2} totalSteps={3} steps={steps} />);
		expect(
			screen.getByRole('navigation', { name: 'Step progress: step 2 of 3' })
		).toBeInTheDocument();
		expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
		const items = screen.getAllByRole('listitem');
		expect(items.map(item => item.getAttribute('aria-label'))).toEqual([
			'Details, step 1 of 3, completed',
			'Pricing, step 2 of 3, current',
			'Review, step 3 of 3, upcoming',
		]);
		expect(items[1]).toHaveAttribute('aria-current', 'step');
		expect(screen.queryByRole('button')).not.toBeInTheDocument();
	});

	it('navigates with the keyboard and skips disabled steps', async () => {
		const user = userEvent.setup();
		const onStepClick = vi.fn();
		render(
			<Stepper
				currentStep={1}
				totalSteps={3}
				steps={steps}
				onStepClick={onStepClick}
				disabledSteps={[2]}
			/>
		);
		expect(screen.getByRole('button', { name: /^Details/ })).toHaveAttribute(
			'aria-current',
			'step'
		);
		expect(
			screen.queryByRole('button', { name: /^Pricing/ })
		).not.toBeInTheDocument();

		await user.tab();
		await user.tab();
		expect(screen.getByRole('button', { name: /^Review/ })).toHaveFocus();
		await user.keyboard('{Enter}');
		expect(onStepClick).toHaveBeenCalledExactlyOnceWith(3);
	});

	it('is read-only when steps are not clickable', () => {
		render(
			<Stepper
				currentStep={1}
				totalSteps={2}
				onStepClick={vi.fn()}
				clickableSteps={false}
			/>
		);
		expect(screen.queryByRole('button')).not.toBeInTheDocument();
	});

	it.each([
		[0, 1],
		[9, 3],
	])('clamps an out-of-range step %i to %i', (currentStep, expected) => {
		render(<Stepper currentStep={currentStep} totalSteps={3} />);
		expect(screen.getByText(`Step ${expected} of 3`)).toBeInTheDocument();
	});
});
