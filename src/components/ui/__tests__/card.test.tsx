import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
	Card,
	CardHeader,
	CardTitle,
	CardDescription,
	CardContent,
	CardFooter,
} from '@/components/ui/card';

describe('Card', () => {
	it('renders card container with proper styling', () => {
		render(
			<Card>
				<div>Card content</div>
			</Card>
		);

		const card = screen.getByText('Card content').closest('[data-slot="card"]');
		expect(card).toBeInTheDocument();
		expect(card).toHaveClass('rounded-xl', 'border', 'bg-card');
	});

	it('renders card header', () => {
		render(
			<Card>
				<CardHeader>Header content</CardHeader>
			</Card>
		);

		const header = screen.getByText('Header content');
		expect(header).toBeInTheDocument();
		expect(header).toHaveClass('p-6');
	});

	it('renders card title with proper styling', () => {
		render(
			<Card>
				<CardHeader>
					<CardTitle>Card Title</CardTitle>
				</CardHeader>
			</Card>
		);

		const title = screen.getByText('Card Title');
		expect(title).toBeInTheDocument();
		expect(title).toHaveClass('font-semibold');
	});

	it('renders card description', () => {
		render(
			<Card>
				<CardHeader>
					<CardTitle>Title</CardTitle>
					<CardDescription>This is the description</CardDescription>
				</CardHeader>
			</Card>
		);

		const description = screen.getByText('This is the description');
		expect(description).toBeInTheDocument();
		expect(description).toHaveClass('text-muted-foreground', 'text-sm');
	});

	it('renders card content', () => {
		render(
			<Card>
				<CardContent>
					<p>Content goes here</p>
				</CardContent>
			</Card>
		);

		const content = screen.getByText('Content goes here').closest(
			'[data-slot="card-content"]'
		);
		expect(content).toBeInTheDocument();
		expect(content).toHaveClass('p-6', 'pt-0');
	});

	it('renders card footer', () => {
		render(
			<Card>
				<CardFooter>Footer content</CardFooter>
			</Card>
		);

		const footer = screen.getByText('Footer content');
		expect(footer).toBeInTheDocument();
		expect(footer).toHaveClass('flex', 'items-center', 'p-6', 'pt-0');
	});

	it('composes a complete card layout', () => {
		render(
			<Card>
				<CardHeader>
					<CardTitle>Product</CardTitle>
					<CardDescription>A sample product card</CardDescription>
				</CardHeader>
				<CardContent>
					<p>Price: $99</p>
				</CardContent>
				<CardFooter>
					<button>Add to cart</button>
				</CardFooter>
			</Card>
		);

		expect(screen.getByText('Product')).toBeInTheDocument();
		expect(screen.getByText('A sample product card')).toBeInTheDocument();
		expect(screen.getByText('Price: $99')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /add to cart/i })).toBeInTheDocument();
	});

	it('allows custom className override', () => {
		render(
			<Card className="custom-class">
				<div>Content</div>
			</Card>
		);

		const card = screen.getByText('Content').closest('[data-slot="card"]');
		expect(card).toHaveClass('custom-class');
	});

	it('preserves semantic HTML structure', () => {
		render(
			<Card>
				<CardHeader>
					<CardTitle>Title</CardTitle>
				</CardHeader>
				<CardContent>Body</CardContent>
			</Card>
		);

		const card = screen.getByText('Title').closest('[data-slot="card"]');
		expect(card).toBeInTheDocument();
		expect(card?.tagName).toBe('DIV');
	});

	it('supports multiple cards in a row', () => {
		render(
			<div>
				<Card>
					<CardTitle>Card 1</CardTitle>
				</Card>
				<Card>
					<CardTitle>Card 2</CardTitle>
				</Card>
				<Card>
					<CardTitle>Card 3</CardTitle>
				</Card>
			</div>
		);

		expect(screen.getByText('Card 1')).toBeInTheDocument();
		expect(screen.getByText('Card 2')).toBeInTheDocument();
		expect(screen.getByText('Card 3')).toBeInTheDocument();
	});

	it('nests content properly with realistic data', () => {
		render(
			<Card>
				<CardHeader>
					<CardTitle>User Profile</CardTitle>
					<CardDescription>Last updated today</CardDescription>
				</CardHeader>
				<CardContent>
					<div>
						<p>Email: user@example.com</p>
						<p>Status: Active</p>
					</div>
				</CardContent>
				<CardFooter>
					<button>Edit</button>
					<button>Delete</button>
				</CardFooter>
			</Card>
		);

		expect(screen.getByText('User Profile')).toBeInTheDocument();
		expect(screen.getByText('Last updated today')).toBeInTheDocument();
		expect(screen.getByText('Email: user@example.com')).toBeInTheDocument();
		expect(screen.getByText('Status: Active')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
	});

	it('renders with accessible attributes', () => {
		render(
			<Card>
				<CardHeader>
					<CardTitle>Article</CardTitle>
				</CardHeader>
				<CardContent>Article text</CardContent>
			</Card>
		);

		const header = screen.getByText('Article').closest('[data-slot="card-header"]');
		expect(header).toBeInTheDocument();

		const content = screen.getByText('Article text').closest(
			'[data-slot="card-content"]'
		);
		expect(content).toBeInTheDocument();
	});
});
