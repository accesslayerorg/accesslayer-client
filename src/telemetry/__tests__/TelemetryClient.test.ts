import { describe, expect, it, vi } from 'vitest';
import { TelemetryClient } from '../TelemetryClient';
import { BUILD_COMMIT, BUILD_VERSION } from '@/utils/buildInfo.utils';

describe('TelemetryClient build identity (#1569)', () => {
	it('attaches build version and commit to every event', () => {
		const client = new TelemetryClient();
		const postMessage = vi.fn();
		// No real worker in tests, so capture what would be posted to it.
		(client as unknown as { worker: unknown }).worker = { postMessage };

		client.track({
			type: 'UserAction',
			action: 'click',
			target: 'button',
			metadata: {},
		});
		client.track({
			type: 'ComponentError',
			componentName: 'TradePanel',
			errorMessage: 'boom',
			errorStack: 'stack',
			buildId: BUILD_COMMIT,
		});

		expect(postMessage).toHaveBeenCalledTimes(2);
		for (const [message] of postMessage.mock.calls) {
			expect(message.kind).toBe('TRACK');
			expect(message.event.buildVersion).toBe(BUILD_VERSION);
			expect(message.event.buildCommit).toBe(BUILD_COMMIT);
			expect(message.event.buildVersion).toBeTruthy();
			expect(message.event.buildCommit).toBeTruthy();
		}
	});
});
