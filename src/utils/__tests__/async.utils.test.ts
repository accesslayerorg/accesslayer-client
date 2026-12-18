import { afterEach, describe, expect, it, vi } from 'vitest';
import { runAsyncTask } from '@/utils/async.utils';
import { logger } from '@/utils/logger';

describe('runAsyncTask (#1537)', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('runs a resolved async task without logging', async () => {
		const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
		const task = vi.fn().mockResolvedValue('done');

		runAsyncTask(task, 'Task failed');
		await Promise.resolve();

		expect(task).toHaveBeenCalledTimes(1);
		expect(errorSpy).not.toHaveBeenCalled();
	});

	it('logs a rejected async task with its context', async () => {
		const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
		const failure = new Error('network down');

		runAsyncTask(() => Promise.reject(failure), 'Failed to load wallet');
		await Promise.resolve();

		expect(errorSpy).toHaveBeenCalledWith('Failed to load wallet', {
			error: failure,
		});
	});

	it('logs a synchronous throw without letting it escape', () => {
		const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
		const failure = new Error('synchronous failure');

		expect(() => {
			runAsyncTask(() => {
				throw failure;
			}, 'Failed to submit transaction');
		}).not.toThrow();

		expect(errorSpy).toHaveBeenCalledWith('Failed to submit transaction', {
			error: failure,
		});
	});

	it('accepts synchronous tasks that return no promise', () => {
		const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});

		runAsyncTask(() => undefined, 'No-op task');

		expect(errorSpy).not.toHaveBeenCalled();
	});
});
