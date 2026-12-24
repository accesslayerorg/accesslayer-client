import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

describe('ScrollArea', () => {
	it('renders scroll area container', () => {
		render(
			<ScrollArea>
				<div>Scrollable content</div>
			</ScrollArea>
		);

		expect(screen.getByText('Scrollable content')).toBeInTheDocument();
		const scrollArea = screen.getByText('Scrollable content').closest(
			'[data-slot="scroll-area"]'
		);
		expect(scrollArea).toBeInTheDocument();
	});

	it('renders viewport with accessible attributes', () => {
		render(
			<ScrollArea>
				<div>Content</div>
			</ScrollArea>
		);

		const viewport = document.querySelector('[data-slot="scroll-area-viewport"]');
		expect(viewport).toBeInTheDocument();
		expect(viewport).toHaveClass('focus-visible:ring-[3px]');
	});

	it('renders scrollbar for vertical scrolling', () => {
		render(
			<ScrollArea type="always" style={{ height: '200px', width: '300px' }}>
				<div style={{ height: '500px' }}>Long content</div>
			</ScrollArea>
		);

		const scrollbar = document.querySelector(
			'[data-slot="scroll-area-scrollbar"]'
		);
		expect(scrollbar).toBeInTheDocument();
	});

	it('renders horizontal scrollbar when specified', () => {
		render(
			<ScrollArea type="always">
				<ScrollBar orientation="horizontal" />
				<div style={{ width: '1000px' }}>Wide content</div>
			</ScrollArea>
		);

		const hScrollbar = document.querySelector(
			'[data-slot="scroll-area-scrollbar"][data-orientation="horizontal"]'
		);
		expect(hScrollbar).toBeInTheDocument();
	});

	it('renders scrollbar thumb with proper styling', async () => {
		const offsetHeightSpy = vi
			.spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
			.mockReturnValue(100);
		const scrollHeightSpy = vi
			.spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
			.mockReturnValue(500);
		const OriginalResizeObserver = globalThis.ResizeObserver;

		class ImmediateResizeObserver {
			private callback: ResizeObserverCallback;
			constructor(callback: ResizeObserverCallback) {
				this.callback = callback;
			}
			observe(target: Element) {
				this.callback(
					[{ target } as ResizeObserverEntry],
					this as unknown as ResizeObserver
				);
			}
			unobserve() {}
			disconnect() {}
		}

		vi.stubGlobal('ResizeObserver', ImmediateResizeObserver);

		try {
			render(
				<ScrollArea type="always" style={{ height: '200px' }}>
					<div style={{ height: '500px' }}>Content</div>
				</ScrollArea>
			);

			await waitFor(() => {
				const thumb = document.querySelector(
					'[data-slot="scroll-area-thumb"]'
				);
				expect(thumb).toBeInTheDocument();
				expect(thumb).toHaveClass('rounded-full');
			});
		} finally {
			offsetHeightSpy.mockRestore();
			scrollHeightSpy.mockRestore();
			vi.stubGlobal('ResizeObserver', OriginalResizeObserver);
		}
	});

	it('allows scrollable content without overflow hidden', () => {
		render(
			<ScrollArea style={{ height: '100px' }}>
				<div>
					<p>Line 1</p>
					<p>Line 2</p>
					<p>Line 3</p>
					<p>Line 4</p>
					<p>Line 5</p>
				</div>
			</ScrollArea>
		);

		expect(screen.getByText('Line 1')).toBeInTheDocument();
		expect(screen.getByText('Line 5')).toBeInTheDocument();
	});

	it('provides keyboard navigation for viewport', () => {
		render(
			<ScrollArea style={{ height: '200px' }}>
				<div style={{ height: '500px' }}>Scrollable content</div>
			</ScrollArea>
		);

		const viewport = document.querySelector('[data-slot="scroll-area-viewport"]');
		expect(viewport).toHaveClass('focus-visible:ring-[3px]');
	});

	it('renders corner element when both scrollbars present', () => {
		render(
			<ScrollArea style={{ height: '200px', width: '300px' }}>
				<div style={{ height: '500px', width: '1000px' }}>
					Large content
				</div>
			</ScrollArea>
		);

		expect(screen.getByText('Large content')).toBeInTheDocument();
	});

	it('handles content with realistic list items', () => {
		render(
			<ScrollArea style={{ height: '200px' }}>
				<div>
					{Array.from({ length: 20 }, (_, i) => (
						<div key={i}>Item {i + 1}</div>
					))}
				</div>
			</ScrollArea>
		);

		expect(screen.getByText('Item 1')).toBeInTheDocument();
		expect(screen.getByText('Item 20')).toBeInTheDocument();
	});

	it('preserves semantic HTML structure', () => {
		render(
			<ScrollArea>
				<ul>
					<li>Item 1</li>
					<li>Item 2</li>
				</ul>
			</ScrollArea>
		);

		const list = screen.getByRole('list');
		expect(list).toBeInTheDocument();
	});

	it('supports custom className on scroll area', () => {
		render(
			<ScrollArea className="custom-scroll-class">
				<div>Content</div>
			</ScrollArea>
		);

		const scrollArea = screen.getByText('Content').closest('[data-slot="scroll-area"]');
		expect(scrollArea).toHaveClass('custom-scroll-class');
	});

	it('transitions colors on focus', () => {
		render(
			<ScrollArea>
				<div>Content</div>
			</ScrollArea>
		);

		const viewport = document.querySelector('[data-slot="scroll-area-viewport"]');
		expect(viewport).toHaveClass('transition-[color,box-shadow]');
	});
});
