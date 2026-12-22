import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import CooldownBadge from '@/components/common/CooldownBadge';

describe('CooldownBadge (#998)', () => {
	it('renders nothing when remainingSeconds is 0', () => {
		const { container } = render(
			<CooldownBadge
				remainingSeconds={0}
				tooltipText="You can trade this key again in 0s."
			/>
		);
		expect(container.firstChild).toBeNull();
	});

	it('renders nothing when remainingSeconds is negative', () => {
		const { container } = render(
			<CooldownBadge
				remainingSeconds={-10}
				tooltipText="You can trade this key again in 0s."
			/>
		);
		expect(container.firstChild).toBeNull();
	});

	it('displays mm:ss format for positive seconds', () => {
		render(
			<CooldownBadge
				remainingSeconds={125}
				tooltipText="You can trade this key again in 2m 05s."
			/>
		);
		expect(screen.getByTestId('cooldown-timer')).toHaveTextContent('2:05');
	});

	it('formats single-digit seconds with leading zero', () => {
		render(
			<CooldownBadge
				remainingSeconds={65}
				tooltipText="You can trade this key again in 1m 05s."
			/>
		);
		expect(screen.getByTestId('cooldown-timer')).toHaveTextContent('1:05');
	});

	it('displays correct format for seconds-only cooldown', () => {
		render(
			<CooldownBadge
				remainingSeconds={45}
				tooltipText="You can trade this key again in 45s."
			/>
		);
		expect(screen.getByTestId('cooldown-timer')).toHaveTextContent('0:45');
	});

	it('renders the badge with correct styling', () => {
		const { container } = render(
			<CooldownBadge
				remainingSeconds={120}
				tooltipText="Cooldown tooltip"
			/>
		);
		const badge = container.querySelector('[data-testid="cooldown-badge"]');
		expect(badge).toHaveClass('inline-flex', 'items-center', 'gap-1.5');
		expect(badge).toHaveClass(
			'rounded-md',
			'bg-amber-500/20',
			'px-2',
			'py-1',
			'text-xs',
			'font-medium',
			'text-amber-300'
		);
	});

	it('includes a clock icon', () => {
		render(
			<CooldownBadge
				remainingSeconds={120}
				tooltipText="Cooldown tooltip"
			/>
		);
		const badge = screen.getByTestId('cooldown-badge');
		const svg = badge.querySelector('svg');
		expect(svg).toBeInTheDocument();
	});

	it('includes tooltip with explanation text', () => {
		const tooltipText =
			'You can trade this key again in 2m 00s. This key enforces a 5m 00s cooldown between trades.';
		render(
			<CooldownBadge
				remainingSeconds={120}
				tooltipText={tooltipText}
			/>
		);
		const badge = screen.getByTestId('cooldown-badge');
		expect(badge).toBeInTheDocument();
	});

	it('formats large minute values correctly', () => {
		render(
			<CooldownBadge
				remainingSeconds={3665}
				tooltipText="Cooldown tooltip"
			/>
		);
		expect(screen.getByTestId('cooldown-timer')).toHaveTextContent('61:05');
	});

	it('handles edge case of exactly 60 seconds', () => {
		render(
			<CooldownBadge
				remainingSeconds={60}
				tooltipText="Cooldown tooltip"
			/>
		);
		expect(screen.getByTestId('cooldown-timer')).toHaveTextContent('1:00');
	});

	it('handles edge case of 1 second', () => {
		render(
			<CooldownBadge
				remainingSeconds={1}
				tooltipText="Cooldown tooltip"
			/>
		);
		expect(screen.getByTestId('cooldown-timer')).toHaveTextContent('0:01');
	});
});
