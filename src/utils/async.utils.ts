import { logger } from '@/utils/logger';

/**
 * Runs an async task that is intentionally not awaited (for example, a React
 * event handler whose prop expects a `void` return) and logs any rejection.
 *
 * Use this instead of marking a bare promise as ignored with `void` when the
 * task does not already surface its own error to the user.
 */
export function runAsyncTask(
	task: () => Promise<unknown> | unknown,
	context: string
): void {
	try {
		void Promise.resolve(task()).catch(error => {
			logger.error(context, { error });
		});
	} catch (error) {
		logger.error(context, { error });
	}
}
