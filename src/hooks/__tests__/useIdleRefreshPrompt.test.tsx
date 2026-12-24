import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useIdleRefreshPrompt } from '@/hooks/useIdleRefreshPrompt';

describe('useIdleRefreshPrompt', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it('shows the prompt after the idle threshold and calls onIdle', () => {
		const onIdle = vi.fn();
		const { result } = renderHook(() =>
			useIdleRefreshPrompt({ thresholdMs: 1000, onIdle })
		);
		expect(result.current.isPromptVisible).toBe(false);

		act(() => {
			vi.advanceTimersByTime(999);
		});
		expect(result.current.isPromptVisible).toBe(false);

		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(result.current.isPromptVisible).toBe(true);
		expect(onIdle).toHaveBeenCalledTimes(1);
	});

	it('interaction resets the timer and hides a visible prompt', () => {
		const { result } = renderHook(() =>
			useIdleRefreshPrompt({ thresholdMs: 1000 })
		);

		act(() => {
			vi.advanceTimersByTime(900);
			window.dispatchEvent(new Event('keydown'));
			vi.advanceTimersByTime(900);
		});
		expect(result.current.isPromptVisible).toBe(false);

		act(() => {
			vi.advanceTimersByTime(100);
		});
		expect(result.current.isPromptVisible).toBe(true);

		act(() => {
			window.dispatchEvent(new Event('mousemove'));
		});
		expect(result.current.isPromptVisible).toBe(false);
	});

	it('dismiss and reset hide the prompt and restart the timer', () => {
		const { result } = renderHook(() =>
			useIdleRefreshPrompt({ thresholdMs: 1000 })
		);

		act(() => {
			result.current.showPrompt();
		});
		expect(result.current.isPromptVisible).toBe(true);

		act(() => {
			result.current.dismissPrompt();
		});
		expect(result.current.isPromptVisible).toBe(false);

		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(result.current.isPromptVisible).toBe(true);

		act(() => {
			result.current.resetTimer();
		});
		expect(result.current.isPromptVisible).toBe(false);
	});

	it('removes listeners and clears the timer on unmount', () => {
		const removeSpy = vi.spyOn(window, 'removeEventListener');
		const onIdle = vi.fn();
		const { unmount } = renderHook(() =>
			useIdleRefreshPrompt({ thresholdMs: 1000, onIdle })
		);

		unmount();
		act(() => {
			vi.advanceTimersByTime(5000);
		});

		expect(onIdle).not.toHaveBeenCalled();
		for (const event of [
			'mousemove',
			'keydown',
			'pointerdown',
			'touchstart',
			'scroll',
		]) {
			expect(removeSpy).toHaveBeenCalledWith(event, expect.any(Function));
		}
	});

	it('lets the user dismiss the prompt from the page', async () => {
		vi.useRealTimers();
		const user = userEvent.setup();

		function Harness() {
			const { isPromptVisible, showPrompt, dismissPrompt } =
				useIdleRefreshPrompt({ thresholdMs: 60_000 });
			return (
				<div>
					<button type="button" onClick={showPrompt}>
						Show prompt
					</button>
					{isPromptVisible && (
						<div role="alert">
							<p>Still there?</p>
							<button type="button" onClick={dismissPrompt}>
								Dismiss
							</button>
						</div>
					)}
				</div>
			);
		}

		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Show prompt' }));
		expect(screen.getByRole('alert')).toHaveTextContent('Still there?');

		await user.click(screen.getByRole('button', { name: 'Dismiss' }));
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});
});
