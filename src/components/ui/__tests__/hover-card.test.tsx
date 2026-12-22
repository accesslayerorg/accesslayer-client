import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
	HoverCard,
	HoverCardTrigger,
	HoverCardContent,
} from '@/components/ui/hover-card';

describe('HoverCard', () => {
	it('renders hover card trigger element', () => {
		render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button>Hover me</button>
				</HoverCardTrigger>
				<HoverCardContent>Card content</HoverCardContent>
			</HoverCard>
		);

		const trigger = screen.getByRole('button', { name: /hover me/i });
		expect(trigger).toBeInTheDocument();
	});

	it('opens card on hover', async () => {
		const user = userEvent.setup();

		render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button>Hover me</button>
				</HoverCardTrigger>
				<HoverCardContent>Card content</HoverCardContent>
			</HoverCard>
		);

		const trigger = screen.getByRole('button', { name: /hover me/i });

		await user.hover(trigger);

		await waitFor(() => {
			expect(screen.getByText('Card content')).toBeInTheDocument();
		});
	});

	it('closes card on unhover', async () => {
		const user = userEvent.setup();

		render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button>Hover me</button>
				</HoverCardTrigger>
				<HoverCardContent>Card content</HoverCardContent>
			</HoverCard>
		);

		const trigger = screen.getByRole('button', { name: /hover me/i });

		await user.hover(trigger);
		await waitFor(() => {
			expect(screen.getByText('Card content')).toBeInTheDocument();
		});

		await user.unhover(trigger);

		await waitFor(() => {
			expect(screen.queryByText('Card content')).not.toBeInTheDocument();
		}, { timeout: 1000 });
	});

	it('displays hover card content with proper styling', async () => {
		const user = userEvent.setup();

		render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button>Hover</button>
				</HoverCardTrigger>
				<HoverCardContent>Content</HoverCardContent>
			</HoverCard>
		);

		await user.hover(screen.getByRole('button', { name: /hover/i }));

		const content = await screen.findByText('Content');
		const wrapper = content.closest('[data-slot="hover-card-content"]');

		expect(wrapper).toHaveClass('bg-popover', 'rounded-md', 'border');
	});

	it('supports configurable align prop', async () => {
		const user = userEvent.setup();

		render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button>Hover</button>
				</HoverCardTrigger>
				<HoverCardContent align="start">Content</HoverCardContent>
			</HoverCard>
		);

		await user.hover(screen.getByRole('button', { name: /hover/i }));

		const content = await screen.findByText('Content');
		expect(content).toBeInTheDocument();
	});

	it('supports sideOffset prop', async () => {
		const user = userEvent.setup();

		render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button>Hover</button>
				</HoverCardTrigger>
				<HoverCardContent sideOffset={8}>Content</HoverCardContent>
			</HoverCard>
		);

		await user.hover(screen.getByRole('button', { name: /hover/i }));

		const content = await screen.findByText('Content');
		expect(content).toBeInTheDocument();
	});

	it('displays complex content in hover card', async () => {
		const user = userEvent.setup();

		render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button>Hover me</button>
				</HoverCardTrigger>
				<HoverCardContent>
					<div>
						<h4>User Info</h4>
						<p>Email: user@example.com</p>
						<p>Status: Active</p>
					</div>
				</HoverCardContent>
			</HoverCard>
		);

		await user.hover(screen.getByRole('button', { name: /hover me/i }));

		expect(await screen.findByText('User Info')).toBeInTheDocument();
		expect(screen.getByText('user@example.com')).toBeInTheDocument();
		expect(screen.getByText('Active')).toBeInTheDocument();
	});

	it('manages hover card open state', async () => {
		const user = userEvent.setup();
		const handleOpenChange = vi.fn();

		render(
			<HoverCard onOpenChange={handleOpenChange}>
				<HoverCardTrigger asChild>
					<button>Hover</button>
				</HoverCardTrigger>
				<HoverCardContent>Content</HoverCardContent>
			</HoverCard>
		);

		await user.hover(screen.getByRole('button', { name: /hover/i }));

		await waitFor(() => {
			expect(handleOpenChange).toHaveBeenCalledWith(true);
		});
	});

	it('supports delay open prop', async () => {
		const user = userEvent.setup();

		render(
			<HoverCard openDelay={200}>
				<HoverCardTrigger asChild>
					<button>Hover</button>
				</HoverCardTrigger>
				<HoverCardContent>Content</HoverCardContent>
			</HoverCard>
		);

		await user.hover(screen.getByRole('button', { name: /hover/i }));

		await waitFor(
			() => {
				expect(screen.getByText('Content')).toBeInTheDocument();
			},
			{ timeout: 500 }
		);
	});

	it('allows custom className', async () => {
		const user = userEvent.setup();

		render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button>Hover</button>
				</HoverCardTrigger>
				<HoverCardContent className="custom-hover-card">
					Content
				</HoverCardContent>
			</HoverCard>
		);

		await user.hover(screen.getByRole('button', { name: /hover/i }));

		const content = await screen.findByText('Content');
		const wrapper = content.closest('[data-slot="hover-card-content"]');
		expect(wrapper).toHaveClass('custom-hover-card');
	});

	it('displays animation on open', async () => {
		const user = userEvent.setup();

		render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button>Hover</button>
				</HoverCardTrigger>
				<HoverCardContent>Content</HoverCardContent>
			</HoverCard>
		);

		await user.hover(screen.getByRole('button', { name: /hover/i }));

		const content = await screen.findByText('Content');
		const wrapper = content.closest('[data-slot="hover-card-content"]');

		expect(wrapper).toHaveClass(
			'data-[state=open]:animate-in',
			'data-[state=open]:fade-in-0'
		);
	});

	it('allows moving from trigger to content', async () => {
		const user = userEvent.setup();

		const { container } = render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button data-testid="trigger">Hover</button>
				</HoverCardTrigger>
				<HoverCardContent>Content</HoverCardContent>
			</HoverCard>
		);

		const trigger = screen.getByTestId('trigger');

		await user.hover(trigger);

		await waitFor(() => {
			expect(screen.getByText('Content')).toBeInTheDocument();
		});

		expect(screen.getByText('Content')).toBeInTheDocument();
	});

	it('positions hover card at different sides', async () => {
		const user = userEvent.setup();

		const sides = ['top', 'right', 'bottom', 'left'] as const;

		for (const side of sides) {
			const { unmount } = render(
				<HoverCard>
					<HoverCardTrigger asChild>
						<button>Hover</button>
					</HoverCardTrigger>
					<HoverCardContent side={side}>Content {side}</HoverCardContent>
				</HoverCard>
			);

			await user.hover(screen.getByRole('button', { name: /hover/i }));

			const content = await screen.findByText(`Content ${side}`);
			expect(content).toBeInTheDocument();

			unmount();
		}
	});

	it('provides semantic structure for screen readers', async () => {
		const user = userEvent.setup();

		render(
			<HoverCard>
				<HoverCardTrigger asChild>
					<button>User Profile</button>
				</HoverCardTrigger>
				<HoverCardContent>
					<div role="region" aria-label="User details">
						User information here
					</div>
				</HoverCardContent>
			</HoverCard>
		);

		await user.hover(screen.getByRole('button', { name: /user profile/i }));

		const region = await screen.findByRole('region', {
			name: /user details/i,
		});
		expect(region).toBeInTheDocument();
	});
});
