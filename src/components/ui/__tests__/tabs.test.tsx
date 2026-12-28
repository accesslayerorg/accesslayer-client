import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
	Tabs,
	TabsList,
	TabsTrigger,
	TabsContent,
} from '@/components/ui/tabs';

describe('Tabs', () => {
	it('renders tabs container', () => {
		render(
			<Tabs>
				<div>Tabs content</div>
			</Tabs>
		);

		expect(screen.getByText('Tabs content')).toBeInTheDocument();
	});

	it('renders tabs list with proper styling', () => {
		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
					<TabsTrigger value="tab2">Tab 2</TabsTrigger>
				</TabsList>
			</Tabs>
		);

		const list = screen.getByRole('tablist');
		expect(list).toBeInTheDocument();
		expect(list).toHaveClass('inline-flex', 'h-10', 'rounded-md');
	});

	it('renders tab triggers as buttons', () => {
		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
					<TabsTrigger value="tab2">Tab 2</TabsTrigger>
					<TabsTrigger value="tab3">Tab 3</TabsTrigger>
				</TabsList>
			</Tabs>
		);

		const tab1 = screen.getByRole('tab', { name: /tab 1/i });
		const tab2 = screen.getByRole('tab', { name: /tab 2/i });
		const tab3 = screen.getByRole('tab', { name: /tab 3/i });

		expect(tab1).toBeInTheDocument();
		expect(tab2).toBeInTheDocument();
		expect(tab3).toBeInTheDocument();
	});

	it('marks active tab with aria-selected', () => {
		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
					<TabsTrigger value="tab2">Tab 2</TabsTrigger>
				</TabsList>
				<TabsContent value="tab1">Content 1</TabsContent>
				<TabsContent value="tab2">Content 2</TabsContent>
			</Tabs>
		);

		const tab1 = screen.getByRole('tab', { name: /tab 1/i });
		expect(tab1).toHaveAttribute('aria-selected', 'true');
	});

	it('marks inactive tabs correctly', () => {
		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
					<TabsTrigger value="tab2">Tab 2</TabsTrigger>
				</TabsList>
			</Tabs>
		);

		const tab2 = screen.getByRole('tab', { name: /tab 2/i });
		expect(tab2).toHaveAttribute('aria-selected', 'false');
	});

	it('switches tabs on click', async () => {
		const user = userEvent.setup();

		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
					<TabsTrigger value="tab2">Tab 2</TabsTrigger>
				</TabsList>
				<TabsContent value="tab1">Content 1</TabsContent>
				<TabsContent value="tab2">Content 2</TabsContent>
			</Tabs>
		);

		const tab2 = screen.getByRole('tab', { name: /tab 2/i });
		await user.click(tab2);

		expect(tab2).toHaveAttribute('aria-selected', 'true');
		await waitFor(() => {
			expect(screen.getByText('Content 2')).toBeInTheDocument();
		});
	});

	it('supports keyboard navigation', async () => {
		const user = userEvent.setup();

		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
					<TabsTrigger value="tab2">Tab 2</TabsTrigger>
					<TabsTrigger value="tab3">Tab 3</TabsTrigger>
				</TabsList>
				<TabsContent value="tab1">Content 1</TabsContent>
				<TabsContent value="tab2">Content 2</TabsContent>
				<TabsContent value="tab3">Content 3</TabsContent>
			</Tabs>
		);

		const tab1 = screen.getByRole('tab', { name: /tab 1/i });
		tab1.focus();

		await user.keyboard('{ArrowRight}');

		const tab2 = screen.getByRole('tab', { name: /tab 2/i });
		await waitFor(() => {
			expect(tab2).toHaveAttribute('aria-selected', 'true');
		});
	});

	it('supports horizontal arrow keys for navigation', async () => {
		const user = userEvent.setup();

		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
					<TabsTrigger value="tab2">Tab 2</TabsTrigger>
				</TabsList>
			</Tabs>
		);

		const tab1 = screen.getByRole('tab', { name: /tab 1/i });
		tab1.focus();

		await user.keyboard('{ArrowRight}');
		const tab2 = screen.getByRole('tab', { name: /tab 2/i });

		await waitFor(() => {
			expect(tab2).toHaveAttribute('aria-selected', 'true');
		});
	});

	it('renders tab content matching active tab', async () => {
		const user = userEvent.setup();

		render(
			<Tabs defaultValue="profile">
				<TabsList>
					<TabsTrigger value="profile">Profile</TabsTrigger>
					<TabsTrigger value="settings">Settings</TabsTrigger>
				</TabsList>
				<TabsContent value="profile">Profile information</TabsContent>
				<TabsContent value="settings">Settings options</TabsContent>
			</Tabs>
		);

		expect(screen.getByText('Profile information')).toBeInTheDocument();
		expect(screen.queryByText('Settings options')).not.toBeInTheDocument();

		await user.click(screen.getByRole('tab', { name: /settings/i }));

		await waitFor(() => {
			expect(screen.queryByText('Profile information')).not.toBeInTheDocument();
			expect(screen.getByText('Settings options')).toBeInTheDocument();
		});
	});

	it('supports disabled tab triggers', () => {
		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
					<TabsTrigger value="tab2" disabled>
						Tab 2 (Disabled)
					</TabsTrigger>
				</TabsList>
			</Tabs>
		);

		const disabledTab = screen.getByRole('tab', { name: /tab 2/i });
		expect(disabledTab).toBeDisabled();
	});

	it('provides focus-visible ring on keyboard focus', () => {
		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
				</TabsList>
			</Tabs>
		);

		const trigger = screen.getByRole('tab', { name: /tab 1/i });
		expect(trigger).toHaveClass('focus-visible:ring-2');
	});

	it('manages multiple tab content panels', () => {
		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
					<TabsTrigger value="tab2">Tab 2</TabsTrigger>
					<TabsTrigger value="tab3">Tab 3</TabsTrigger>
				</TabsList>
				<TabsContent value="tab1">Content 1</TabsContent>
				<TabsContent value="tab2">Content 2</TabsContent>
				<TabsContent value="tab3">Content 3</TabsContent>
			</Tabs>
		);

		expect(screen.getByText('Content 1')).toBeInTheDocument();
		expect(screen.queryByText('Content 2')).not.toBeInTheDocument();
		expect(screen.queryByText('Content 3')).not.toBeInTheDocument();
	});

	it('handles on value change callbacks', async () => {
		const user = userEvent.setup();
		const handleValueChange = vi.fn();

		render(
			<Tabs defaultValue="tab1" onValueChange={handleValueChange}>
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
					<TabsTrigger value="tab2">Tab 2</TabsTrigger>
				</TabsList>
			</Tabs>
		);

		await user.click(screen.getByRole('tab', { name: /tab 2/i }));

		expect(handleValueChange).toHaveBeenCalledWith('tab2');
	});

	it('allows custom className on content panel', () => {
		render(
			<Tabs defaultValue="tab1">
				<TabsList>
					<TabsTrigger value="tab1">Tab 1</TabsTrigger>
				</TabsList>
				<TabsContent value="tab1" className="custom-content-class">
					Custom content
				</TabsContent>
			</Tabs>
		);

		const content = screen.getByText('Custom content');
		expect(content).toHaveClass('custom-content-class');
	});
});
