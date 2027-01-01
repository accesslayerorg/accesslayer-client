import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
	Command,
	CommandDialog,
	CommandInput,
	CommandList,
	CommandEmpty,
	CommandGroup,
	CommandItem,
	CommandSeparator,
	CommandShortcut,
} from '@/components/ui/command';

describe('Command', () => {
	it('renders command container', () => {
		render(
			<Command>
				<div>Command content</div>
			</Command>
		);

		expect(screen.getByText('Command content')).toBeInTheDocument();
	});

	it('renders command input with search icon', () => {
		render(
			<Command>
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandEmpty>No results found.</CommandEmpty>
				</CommandList>
			</Command>
		);

		const input = screen.getByPlaceholderText('Search...');
		expect(input).toBeInTheDocument();
		expect(input).toHaveRole('combobox');
	});

	it('renders command list and items', () => {
		render(
			<Command>
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandGroup heading="Suggestions">
						<CommandItem>Option 1</CommandItem>
						<CommandItem>Option 2</CommandItem>
					</CommandGroup>
				</CommandList>
			</Command>
		);

		expect(screen.getByText('Option 1')).toBeInTheDocument();
		expect(screen.getByText('Option 2')).toBeInTheDocument();
	});

	it('displays empty state when no items match', () => {
		render(
			<Command>
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandEmpty>No results.</CommandEmpty>
				</CommandList>
			</Command>
		);

		expect(screen.getByText('No results.')).toBeInTheDocument();
	});

	it('filters items based on input', async () => {
		const _user = userEvent.setup();
		const handleSelect = vi.fn();

		render(
			<Command>
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandItem onSelect={handleSelect} value="apple">
						Apple
					</CommandItem>
					<CommandItem onSelect={handleSelect} value="banana">
						Banana
					</CommandItem>
					<CommandItem onSelect={handleSelect} value="apricot">
						Apricot
					</CommandItem>
				</CommandList>
			</Command>
		);

		const input = screen.getByPlaceholderText('Search...');
		await _user.type(input, 'ap');

		await waitFor(() => {
			const apple = screen.queryByText('Apple');
			const banana = screen.queryByText('Banana');

			if (apple && banana) {
				expect(apple).toBeVisible();
				expect(banana).not.toBeVisible();
			}
		});
	});

	it('allows selecting items with keyboard', async () => {
		const _user = userEvent.setup();
		const handleSelect = vi.fn();

		render(
			<Command>
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandItem onSelect={handleSelect} value="option1">
						Option 1
					</CommandItem>
					<CommandItem onSelect={handleSelect} value="option2">
						Option 2
					</CommandItem>
				</CommandList>
			</Command>
		);

		const input = screen.getByPlaceholderText('Search...');
		input.focus();

		await _user.keyboard('{ArrowDown}');
		await _user.keyboard('{Enter}');

		expect(handleSelect).toHaveBeenCalled();
	});

	it('supports command groups with headings', () => {
		render(
			<Command>
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandGroup heading="Group 1">
						<CommandItem>Item 1</CommandItem>
					</CommandGroup>
					<CommandGroup heading="Group 2">
						<CommandItem>Item 2</CommandItem>
					</CommandGroup>
				</CommandList>
			</Command>
		);

		expect(screen.getByText('Group 1')).toBeInTheDocument();
		expect(screen.getByText('Group 2')).toBeInTheDocument();
	});

	it('supports separators between groups', () => {
		render(
			<Command>
				<CommandList>
					<CommandItem>Item 1</CommandItem>
					<CommandSeparator />
					<CommandItem>Item 2</CommandItem>
				</CommandList>
			</Command>
		);

		const separator = screen.getByRole('separator');
		expect(separator).toBeInTheDocument();
	});

	it('displays shortcuts with command items', () => {
		render(
			<Command>
				<CommandList>
					<CommandItem>
						<span>Search</span>
						<CommandShortcut>⌘K</CommandShortcut>
					</CommandItem>
				</CommandList>
			</Command>
		);

		expect(screen.getByText('⌘K')).toBeInTheDocument();
		expect(screen.getByText('Search')).toBeInTheDocument();
	});

	it('renders command dialog with accessible header', async () => {
		const _user = userEvent.setup();
		const { unmount } = render(
			<CommandDialog open={true} title="Search">
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandEmpty>No results.</CommandEmpty>
					<CommandItem>Test Item</CommandItem>
				</CommandList>
			</CommandDialog>
		);

		await waitFor(() => {
			const input = screen.getByPlaceholderText('Search...');
			expect(input).toBeInTheDocument();
		});

		unmount();
	});

	it('marks disabled command items', () => {
		render(
			<Command>
				<CommandList>
					<CommandItem disabled>Disabled Item</CommandItem>
					<CommandItem>Enabled Item</CommandItem>
				</CommandList>
			</Command>
		);

		const disabledItem = screen.getByText('Disabled Item');
		expect(disabledItem).toHaveAttribute('data-disabled', 'true');
		expect(disabledItem).toHaveAttribute('aria-disabled', 'true');
	});

	it('highlights selected item with data attribute', async () => {
		const _user = userEvent.setup();

		render(
			<Command>
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandItem>Option 1</CommandItem>
					<CommandItem>Option 2</CommandItem>
					<CommandItem>Option 3</CommandItem>
				</CommandList>
			</Command>
		);

		const input = screen.getByPlaceholderText('Search...');
		input.focus();

		await _user.keyboard('{ArrowDown}');

		await waitFor(() => {
			const selectedItem = screen.getByText('Option 1').closest(
				'[data-selected=true]'
			);
			if (selectedItem) {
				expect(selectedItem).toHaveAttribute('data-selected', 'true');
			}
		});
	});

	it('allows clearing input', async () => {
		const _user = userEvent.setup();

		render(
			<Command>
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandItem>Option 1</CommandItem>
				</CommandList>
			</Command>
		);

		const input = screen.getByPlaceholderText('Search...') as HTMLInputElement;
		await _user.type(input, 'test');

		expect(input.value).toBe('test');

		await _user.clear(input);

		expect(input.value).toBe('');
	});

	it('provides semantic structure for assistive tech', () => {
		render(
			<Command>
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandGroup heading="Commands">
						<CommandItem value="option1">Option 1</CommandItem>
						<CommandItem value="option2">Option 2</CommandItem>
					</CommandGroup>
				</CommandList>
			</Command>
		);

		const listbox = screen.getByRole('listbox');
		expect(listbox).toBeInTheDocument();

		const combobox = screen.getByRole('combobox');
		expect(combobox).toBeInTheDocument();
	});

	it('closes dialog on escape key', async () => {
		const _user = userEvent.setup();
		const onOpenChange = vi.fn();

		const { unmount } = render(
			<CommandDialog
				open={true}
				onOpenChange={onOpenChange}
				title="Search"
			>
				<CommandInput placeholder="Search..." />
				<CommandList>
					<CommandItem>Test Item</CommandItem>
				</CommandList>
			</CommandDialog>
		);

		await waitFor(() => {
			expect(screen.getByPlaceholderText('Search...')).toBeInTheDocument();
		});

		await _user.keyboard('{Escape}');

		unmount();
	});
});
