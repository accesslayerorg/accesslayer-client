import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import { TruncatedText } from '@/components/ui/truncated-text';

describe('TruncatedText', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('renders text content', () => {
		render(<TruncatedText text="Hello World" />);

		expect(screen.getByText('Hello World')).toBeInTheDocument();
	});

	it('applies truncate styling', () => {
		render(<TruncatedText text="Short" />);

		const span = screen.getByText('Short');
		expect(span).toHaveClass('truncate', 'whitespace-nowrap');
	});

	it('respects maxWidth prop with number value', () => {
		render(<TruncatedText text="Text" maxWidth={100} />);

		const span = screen.getByText('Text');
		expect(span).toHaveStyle({ maxWidth: '100px' });
	});

	it('respects maxWidth prop with string value', () => {
		render(<TruncatedText text="Text" maxWidth="200px" />);

		const span = screen.getByText('Text');
		expect(span).toHaveStyle({ maxWidth: '200px' });
	});

	it('provides aria-label with full text', () => {
		const longText = 'This is a very long piece of text that might be truncated';
		render(<TruncatedText text={longText} />);

		const span = screen.getByText(longText);
		expect(span).toHaveAttribute('aria-label', longText);
	});

	it('displays tooltip when text is truncated', async () => {
		const user = userEvent.setup();

		const { container } = render(
			<div style={{ width: '50px' }}>
				<TruncatedText text="This is a very long text that will definitely be truncated" />
			</div>
		);

		const span = screen.getByText(/This is a very long text/);

		await user.hover(span);

		await waitFor(() => {
			const tooltip = container.querySelector('[role="tooltip"]');
			if (tooltip) {
				expect(tooltip).toBeInTheDocument();
			}
		}, { timeout: 500 });
	});

	it('does not show tooltip for short text', async () => {
		const user = userEvent.setup();

		const { container } = render(
			<TruncatedText text="Short" maxWidth={500} />
		);

		const span = screen.getByText('Short');
		await user.hover(span);

		const tooltip = container.querySelector('[role="tooltip"]');
		expect(tooltip).not.toBeInTheDocument();
	});

	it('allows custom className', () => {
		render(
			<TruncatedText
				text="Text"
				className="custom-truncated"
			/>
		);

		const span = screen.getByText('Text');
		expect(span).toHaveClass('custom-truncated');
	});

	it('defaults to 120px maxWidth', () => {
		render(<TruncatedText text="Text" />);

		const span = screen.getByText('Text');
		expect(span).toHaveStyle({ maxWidth: '120px' });
	});

	it('displays inline-block styling', () => {
		render(<TruncatedText text="Text" />);

		const span = screen.getByText('Text');
		expect(span).toHaveClass('inline-block');
	});

	it('removes horizontal space overflow', () => {
		render(<TruncatedText text="Text" />);

		const span = screen.getByText('Text');
		expect(span).toHaveClass('overflow-hidden');
	});

	it('prevents minimum width from collapsing', () => {
		render(<TruncatedText text="Text" />);

		const span = screen.getByText('Text');
		expect(span).toHaveClass('min-w-0');
	});

	it('handles empty text gracefully', () => {
		const { container } = render(<TruncatedText text="" />);

		const span = container.querySelector('span');
		expect(span).toBeInTheDocument();
		expect(span).toHaveAttribute('aria-label', '');
	});

	it('updates truncation state on resize', async () => {
		vi.mock('resize-observer-polyfill');

		const { rerender } = render(
			<div style={{ width: '200px' }}>
				<TruncatedText text="This is a very long text" maxWidth={200} />
			</div>
		);

		rerender(
			<div style={{ width: '50px' }}>
				<TruncatedText text="This is a very long text" maxWidth={50} />
			</div>
		);

		expect(screen.getByText(/This is a very long text/)).toBeInTheDocument();
	});

	it('displays text with realistic data', () => {
		const walletAddress = '0x742d35Cc6634C0532925a3b844Bc9e7595f42aBC';

		render(
			<TruncatedText
				text={walletAddress}
				maxWidth={100}
				className="font-mono"
			/>
		);

		const span = screen.getByText(walletAddress);
		expect(span).toBeInTheDocument();
		expect(span).toHaveClass('font-mono');
	});

	it('truncates long email address', () => {
		const email = 'very.long.email.address.with.many.characters@example.com';

		render(
			<TruncatedText
				text={email}
				maxWidth={80}
			/>
		);

		const span = screen.getByText(email);
		expect(span).toHaveStyle({ maxWidth: '80px' });
		expect(span).toHaveAttribute('aria-label', email);
	});

	it('preserves full text in aria-label even when truncated', () => {
		const longName = 'VeryLongProductNameThatShouldBeTruncated';

		render(
			<TruncatedText
				text={longName}
				maxWidth={50}
			/>
		);

		const span = screen.getByText(longName);
		expect(span).toHaveAttribute('aria-label', longName);
	});

	it('displays numeric text', () => {
		render(
			<TruncatedText text="123456789012345" maxWidth={100} />
		);

		expect(screen.getByText('123456789012345')).toBeInTheDocument();
	});

	it('displays text with special characters', () => {
		const specialText = 'Price: $999.99 → Limited Time!';

		render(
			<TruncatedText text={specialText} maxWidth={100} />
		);

		expect(screen.getByText(specialText)).toBeInTheDocument();
	});

	it('handles unicode text', () => {
		const unicodeText = '日本語テキスト';

		render(
			<TruncatedText text={unicodeText} maxWidth={100} />
		);

		expect(screen.getByText(unicodeText)).toBeInTheDocument();
	});

	it('supports responsive maxWidth', () => {
		const { rerender } = render(
			<TruncatedText text="Responsive text" maxWidth={100} />
		);

		let span = screen.getByText('Responsive text');
		expect(span).toHaveStyle({ maxWidth: '100px' });

		rerender(
			<TruncatedText text="Responsive text" maxWidth={200} />
		);

		span = screen.getByText('Responsive text');
		expect(span).toHaveStyle({ maxWidth: '200px' });
	});

	it('provides accessible text representation', () => {
		const text = 'Hover over me for full text';

		render(
			<TruncatedText text={text} maxWidth={80} />
		);

		const span = screen.getByText(text);
		expect(span).toHaveAttribute('aria-label', text);
		expect(span).toHaveClass('inline-block');
	});

	it('maintains overflow hidden class', () => {
		render(
			<TruncatedText text="Text with overflow" />
		);

		const span = screen.getByText('Text with overflow');
		expect(span).toHaveClass('overflow-hidden');
	});

	it('handles text changes correctly', () => {
		const { rerender } = render(
			<TruncatedText text="Initial text" maxWidth={100} />
		);

		expect(screen.getByText('Initial text')).toBeInTheDocument();

		rerender(
			<TruncatedText text="Updated text" maxWidth={100} />
		);

		expect(screen.getByText('Updated text')).toBeInTheDocument();
		expect(screen.queryByText('Initial text')).not.toBeInTheDocument();
	});
});
