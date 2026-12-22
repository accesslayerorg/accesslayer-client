import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Button } from '@/components/ui/button';
import {
	Popover,
	PopoverTrigger,
	PopoverContent,
	PopoverAnchor,
} from '@/components/ui/popover';

describe('Popover', () => {
	it('renders popover trigger', () => {
		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open popover</Button>
				</PopoverTrigger>
				<PopoverContent>Popover content</PopoverContent>
			</Popover>
		);

		const trigger = screen.getByRole('button', { name: /open popover/i });
		expect(trigger).toBeInTheDocument();
	});

	it('opens popover on trigger click', async () => {
		const user = userEvent.setup();

		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent>Popover content</PopoverContent>
			</Popover>
		);

		const trigger = screen.getByRole('button', { name: /open/i });
		await user.click(trigger);

		const content = await screen.findByText('Popover content');
		expect(content).toBeInTheDocument();
	});

	it('closes popover on escape key', async () => {
		const user = userEvent.setup();

		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent>Popover content</PopoverContent>
			</Popover>
		);

		const trigger = screen.getByRole('button', { name: /open/i });
		await user.click(trigger);

		await screen.findByText('Popover content');

		await user.keyboard('{Escape}');

		await waitFor(() => {
			expect(screen.queryByText('Popover content')).not.toBeInTheDocument();
		});
	});

	it('closes popover on outside click', async () => {
		const user = userEvent.setup();

		const { container } = render(
			<div>
				<div data-testid="outside">Outside area</div>
				<Popover>
					<PopoverTrigger asChild>
						<Button>Open</Button>
					</PopoverTrigger>
					<PopoverContent>Popover content</PopoverContent>
				</Popover>
			</div>
		);

		await user.click(screen.getByRole('button', { name: /open/i }));
		await screen.findByText('Popover content');

		const outside = screen.getByTestId('outside');
		await user.click(outside);

		await waitFor(() => {
			expect(screen.queryByText('Popover content')).not.toBeInTheDocument();
		});
	});

	it('renders popover content with proper styling', async () => {
		const user = userEvent.setup();

		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent>Content</PopoverContent>
			</Popover>
		);

		await user.click(screen.getByRole('button', { name: /open/i }));

		const content = await screen.findByText('Content');
		const contentWrapper = content.closest('[data-slot="popover-content"]');

		expect(contentWrapper).toHaveClass('bg-popover', 'rounded-md', 'border');
	});

	it('positions popover with configurable align', async () => {
		const user = userEvent.setup();

		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent align="start">Content</PopoverContent>
			</Popover>
		);

		await user.click(screen.getByRole('button', { name: /open/i }));

		const content = await screen.findByText('Content');
		expect(content).toBeInTheDocument();
	});

	it('supports sideOffset prop', async () => {
		const user = userEvent.setup();

		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent sideOffset={8}>Content</PopoverContent>
			</Popover>
		);

		await user.click(screen.getByRole('button', { name: /open/i }));

		const content = await screen.findByText('Content');
		expect(content).toBeInTheDocument();
	});

	it('manages popover open state', async () => {
		const user = userEvent.setup();
		const handleOpenChange = vi.fn();

		render(
			<Popover onOpenChange={handleOpenChange}>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent>Content</PopoverContent>
			</Popover>
		);

		await user.click(screen.getByRole('button', { name: /open/i }));

		await waitFor(() => {
			expect(handleOpenChange).toHaveBeenCalledWith(true);
		});
	});

	it('displays complex content', async () => {
		const user = userEvent.setup();

		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent>
					<div>
						<h3>Settings</h3>
						<form>
							<input placeholder="Search..." />
							<button type="button">Save</button>
						</form>
					</div>
				</PopoverContent>
			</Popover>
		);

		await user.click(screen.getByRole('button', { name: /open/i }));

		expect(await screen.findByText('Settings')).toBeInTheDocument();
		expect(screen.getByPlaceholderText('Search...')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
	});

	it('supports anchor element', async () => {
		const user = userEvent.setup();

		render(
			<Popover>
				<PopoverAnchor asChild>
					<div data-testid="anchor">Anchor</div>
				</PopoverAnchor>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent>Content</PopoverContent>
			</Popover>
		);

		const anchor = screen.getByTestId('anchor');
		expect(anchor).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: /open/i }));
		expect(await screen.findByText('Content')).toBeInTheDocument();
	});

	it('provides focus management', async () => {
		const user = userEvent.setup();

		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent>
					<input placeholder="Focus test" autoFocus />
				</PopoverContent>
			</Popover>
		);

		await user.click(screen.getByRole('button', { name: /open/i }));

		const input = await screen.findByPlaceholderText('Focus test');
		expect(input).toBeInTheDocument();
	});

	it('allows custom className', async () => {
		const user = userEvent.setup();

		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent className="custom-popover-class">
					Content
				</PopoverContent>
			</Popover>
		);

		await user.click(screen.getByRole('button', { name: /open/i }));

		const content = await screen.findByText('Content');
		const wrapper = content.closest('[data-slot="popover-content"]');
		expect(wrapper).toHaveClass('custom-popover-class');
	});

	it('displays animation on open', async () => {
		const user = userEvent.setup();

		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent>Content</PopoverContent>
			</Popover>
		);

		await user.click(screen.getByRole('button', { name: /open/i }));

		const content = await screen.findByText('Content');
		const wrapper = content.closest('[data-slot="popover-content"]');

		expect(wrapper).toHaveClass(
			'data-[state=open]:animate-in',
			'data-[state=open]:fade-in-0'
		);
	});

	it('provides form in popover', async () => {
		const user = userEvent.setup();
		const handleSubmit = vi.fn((e) => e.preventDefault());

		render(
			<Popover>
				<PopoverTrigger asChild>
					<Button>Open</Button>
				</PopoverTrigger>
				<PopoverContent>
					<form onSubmit={handleSubmit}>
						<input defaultValue="test" />
						<button type="submit">Submit</button>
					</form>
				</PopoverContent>
			</Popover>
		);

		await user.click(screen.getByRole('button', { name: /open/i }));
		await user.click(screen.getByRole('button', { name: /submit/i }));

		expect(handleSubmit).toHaveBeenCalled();
	});
});
