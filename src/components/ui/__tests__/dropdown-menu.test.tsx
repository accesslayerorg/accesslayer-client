import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Button } from '@/components/ui/button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuTrigger,
	DropdownMenuItem,
	DropdownMenuCheckboxItem,
	DropdownMenuRadioItem,
	DropdownMenuRadioGroup,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuGroup,
	DropdownMenuSub,
	DropdownMenuSubTrigger,
	DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';

describe('DropdownMenu', () => {
	it('renders trigger and opens menu on click', async () => {
		const user = userEvent.setup();
		render(
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button>Open Menu</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuItem>Option 1</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		);

		const trigger = screen.getByRole('button', { name: /open menu/i });
		expect(trigger).toBeInTheDocument();

		await user.click(trigger);

		const menuItem = await screen.findByText('Option 1');
		expect(menuItem).toBeInTheDocument();
		expect(menuItem).toHaveRole('menuitem');
	});

	it('closes menu on item click', async () => {
		const user = userEvent.setup();
		const handleClick = vi.fn();

		render(
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button>Open Menu</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuItem onClick={handleClick}>
						Click Me
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		);

		await user.click(screen.getByRole('button', { name: /open menu/i }));
		await user.click(screen.getByText('Click Me'));

		expect(handleClick).toHaveBeenCalled();
		await waitFor(() => {
			expect(screen.queryByText('Click Me')).not.toBeInTheDocument();
		});
	});

	it('supports checkbox items with checked state', async () => {
		const user = userEvent.setup();
		const handleChange = vi.fn();

		render(
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button>Menu</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuCheckboxItem
						checked={true}
						onCheckedChange={handleChange}
					>
						Checkbox Option
					</DropdownMenuCheckboxItem>
				</DropdownMenuContent>
			</DropdownMenu>
		);

		await user.click(screen.getByRole('button', { name: /menu/i }));
		const checkboxItem = await screen.findByText('Checkbox Option');

		expect(checkboxItem).toHaveAttribute('data-state', 'checked');
		expect(checkboxItem).toHaveRole('menuitemcheckbox');

		await user.click(checkboxItem);
		expect(handleChange).toHaveBeenCalledWith(false);
	});

	it('supports radio items with radio groups', async () => {
		const user = userEvent.setup();
		const handleChange = vi.fn();

		render(
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button>Menu</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuRadioGroup
						value="option1"
						onValueChange={handleChange}
					>
						<DropdownMenuRadioItem value="option1">
							Option 1
						</DropdownMenuRadioItem>
						<DropdownMenuRadioItem value="option2">
							Option 2
						</DropdownMenuRadioItem>
					</DropdownMenuRadioGroup>
				</DropdownMenuContent>
			</DropdownMenu>
		);

		await user.click(screen.getByRole('button', { name: /menu/i }));

		const option1 = await screen.findByText('Option 1');
		expect(option1).toHaveRole('menuitemradio');
		expect(option1).toHaveAttribute('data-state', 'checked');

		await user.click(screen.getByText('Option 2'));
		expect(handleChange).toHaveBeenCalledWith('option2');
	});

	it('supports disabled items', async () => {
		const user = userEvent.setup();
		const handleClick = vi.fn();

		render(
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button>Menu</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuItem disabled onClick={handleClick}>
						Disabled Option
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		);

		await user.click(screen.getByRole('button', { name: /menu/i }));
		const disabledItem = await screen.findByText('Disabled Option');

		expect(disabledItem).toHaveAttribute('data-disabled');
		expect(disabledItem).toHaveAttribute('aria-disabled', 'true');

		await user.click(disabledItem);
		expect(handleClick).not.toHaveBeenCalled();
	});

	it('supports keyboard navigation', async () => {
		const user = userEvent.setup();

		render(
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button>Menu</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuItem>Option 1</DropdownMenuItem>
					<DropdownMenuItem>Option 2</DropdownMenuItem>
					<DropdownMenuItem>Option 3</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		);

		const trigger = screen.getByRole('button', { name: /menu/i });
		await user.click(trigger);

		await user.keyboard('{ArrowDown}');
		const option1 = screen.getByText('Option 1');
		expect(option1).toHaveAttribute('data-highlighted');

		await user.keyboard('{ArrowDown}');
		const option2 = screen.getByText('Option 2');
		expect(option2).toHaveAttribute('data-highlighted');
	});

	it('supports label and separator', async () => {
		const user = userEvent.setup();

		render(
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button>Menu</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuLabel>Section 1</DropdownMenuLabel>
					<DropdownMenuItem>Option 1</DropdownMenuItem>
					<DropdownMenuSeparator />
					<DropdownMenuLabel>Section 2</DropdownMenuLabel>
					<DropdownMenuItem>Option 2</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		);

		await user.click(screen.getByRole('button', { name: /menu/i }));

		expect(screen.getByText('Section 1')).toBeInTheDocument();
		expect(screen.getByText('Section 2')).toBeInTheDocument();
		const separator = screen.getByRole('separator');
		expect(separator).toBeInTheDocument();
	});

	it('supports submenu', async () => {
		const user = userEvent.setup();

		render(
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button>Menu</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuSub>
						<DropdownMenuSubTrigger>Submenu</DropdownMenuSubTrigger>
						<DropdownMenuSubContent>
							<DropdownMenuItem>Nested Option 1</DropdownMenuItem>
							<DropdownMenuItem>Nested Option 2</DropdownMenuItem>
						</DropdownMenuSubContent>
					</DropdownMenuSub>
				</DropdownMenuContent>
			</DropdownMenu>
		);

		await user.click(screen.getByRole('button', { name: /menu/i }));

		const subTrigger = await screen.findByText('Submenu');
		expect(subTrigger).toHaveRole('menuitem');

		await user.click(subTrigger);

		const nestedOption = await screen.findByText('Nested Option 1');
		expect(nestedOption).toBeInTheDocument();
	});

	it('closes on escape key', async () => {
		const user = userEvent.setup();

		render(
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button>Menu</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuItem>Option 1</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		);

		await user.click(screen.getByRole('button', { name: /menu/i }));
		await screen.findByText('Option 1');

		await user.keyboard('{Escape}');

		await waitFor(() => {
			expect(screen.queryByText('Option 1')).not.toBeInTheDocument();
		});
	});

	it('supports destructive variant', async () => {
		const user = userEvent.setup();

		render(
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button>Menu</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent>
					<DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		);

		await user.click(screen.getByRole('button', { name: /menu/i }));
		const deleteItem = await screen.findByText('Delete');

		expect(deleteItem).toHaveAttribute('data-variant', 'destructive');
	});
});
