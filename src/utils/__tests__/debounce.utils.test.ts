import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { debounce } from '@/utils/debounce.utils';

describe('debounce utility (#134)', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('delays invocation until the delay has elapsed', () => {
		const fn = vi.fn();
		const debounced = debounce(fn, 300);

		debounced('alp');
		expect(fn).not.toHaveBeenCalled();

		vi.advanceTimersByTime(299);
		expect(fn).not.toHaveBeenCalled();

		vi.advanceTimersByTime(1);
		expect(fn).toHaveBeenCalledTimes(1);
		expect(fn).toHaveBeenCalledWith('alp');
		expect(debounced.isPending()).toBe(false);
	});

	it('resets the timer on rapid calls and invokes only with the latest arguments', () => {
		const fn = vi.fn();
		const debounced = debounce(fn, 300);

		debounced('a');
		vi.advanceTimersByTime(150);
		debounced('al');
		vi.advanceTimersByTime(150);
		debounced('alp');
		vi.advanceTimersByTime(299);
		expect(fn).not.toHaveBeenCalled();

		vi.advanceTimersByTime(1);
		expect(fn).toHaveBeenCalledTimes(1);
		expect(fn).toHaveBeenCalledWith('alp');
	});

	it('cancels a pending invocation', () => {
		const fn = vi.fn();
		const debounced = debounce(fn, 300);

		debounced('alp');
		expect(debounced.isPending()).toBe(true);

		debounced.cancel();
		expect(debounced.isPending()).toBe(false);

		vi.advanceTimersByTime(300);
		expect(fn).not.toHaveBeenCalled();
	});

	it('flushes a pending invocation immediately with the latest arguments', () => {
		const fn = vi.fn();
		const debounced = debounce(fn, 300);

		debounced('a');
		debounced('alp');
		debounced.flush();

		expect(fn).toHaveBeenCalledTimes(1);
		expect(fn).toHaveBeenCalledWith('alp');
		expect(debounced.isPending()).toBe(false);

		vi.advanceTimersByTime(300);
		expect(fn).toHaveBeenCalledTimes(1);
	});

	it('does nothing when flushing with no pending invocation', () => {
		const fn = vi.fn();
		const debounced = debounce(fn, 300);

		debounced.flush();
		expect(fn).not.toHaveBeenCalled();
	});

	it('keeps separate timer state per debounced function', () => {
		const first = vi.fn();
		const second = vi.fn();
		const debouncedFirst = debounce(first, 300);
		const debouncedSecond = debounce(second, 300);

		debouncedFirst('first');
		debouncedSecond('second');
		debouncedFirst.cancel();

		vi.advanceTimersByTime(300);
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledOnce();
		expect(second).toHaveBeenCalledWith('second');
	});
});
