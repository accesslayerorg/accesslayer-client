import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	swapNotificationSocket,
	type SwapNotificationEvent,
} from '../swapNotifications.service';
import { socketClient } from '../socketClient';

vi.mock('@/utils/env.utils', () => ({
	env: { VITE_WEBSOCKET_URL: 'wss://swap.test/ws' },
}));

vi.mock('../socketClient', () => ({
	socketClient: {
		subscribe: vi.fn(),
		canConnect: vi.fn(() => true),
		getStatus: vi.fn(() => 'disconnected'),
	},
}));

const mockSubscribe = vi.mocked(socketClient.subscribe);

type Handler = (data: unknown) => void;

/** Captures the handler the service registers with the socket client. */
function captureHandler(): Handler {
	const call = mockSubscribe.mock.calls.at(-1);
	if (!call) throw new Error('subscribe was not called');
	return call[1].onMessage as Handler;
}

describe('swapNotificationSocket (#1650)', () => {
	let unsubscribe: () => void;

	beforeEach(() => {
		vi.clearAllMocks();
		mockSubscribe.mockReturnValue(vi.fn());
		unsubscribe = () => {};
	});

	afterEach(() => {
		unsubscribe();
	});

	it('is enabled when a websocket url is configured', () => {
		expect(swapNotificationSocket.isEnabled).toBe(true);
	});

	it('subscribes on the wallet topic and normalizes an accepted event', () => {
		const events: SwapNotificationEvent[] = [];
		unsubscribe = swapNotificationSocket.subscribe(
			'GWALLET',
			event => void events.push(event)
		);

		expect(mockSubscribe).toHaveBeenCalledWith(
			'wss://swap.test/ws',
			expect.objectContaining({ topic: 'wallet:GWALLET' })
		);

		captureHandler()({
			type: 'atomic-swap-proposal-accepted',
			proposalId: 'swap_1',
			wallet: 'GWALLET',
			occurredAt: '2026-12-28T10:00:00.000Z',
		});

		expect(events).toEqual([
			{
				kind: 'proposal-accepted',
				proposalId: 'swap_1',
				wallet: 'GWALLET',
				occurredAt: '2026-12-28T10:00:00.000Z',
			},
		]);
	});

	it.each([
		['atomic-swap-proposal-created', 'proposal-created'],
		['atomic-swap-proposal-cancelled', 'proposal-cancelled'],
		['atomic-swap-executed', 'swap-executed'],
	])('maps %s to %s', (wireName, kind) => {
		const events: SwapNotificationEvent[] = [];
		unsubscribe = swapNotificationSocket.subscribe('GWALLET', event =>
			events.push(event)
		);

		captureHandler()({ type: wireName, proposalId: 'swap_2' });

		expect(events).toHaveLength(1);
		expect(events[0]).toMatchObject({
			kind,
			proposalId: 'swap_2',
			wallet: null,
			occurredAt: null,
		});
	});

	it('ignores unrelated and malformed payloads', () => {
		const handler = vi.fn();
		unsubscribe = swapNotificationSocket.subscribe('GWALLET', handler);
		const onMessage = captureHandler();

		onMessage({ type: 'key-price-updated', proposalId: 'swap_3' });
		onMessage({ type: 'atomic-swap-proposal-accepted' });
		onMessage('nope');
		onMessage(null);

		expect(handler).not.toHaveBeenCalled();
	});

	it('stops delivering events once unsubscribed', () => {
		// The socket-level unsubscribe returned by the client is what the
		// service must hand back and call.
		const stopSocket = vi.fn();
		mockSubscribe.mockReturnValue(stopSocket);
		const handler = vi.fn();
		const stop = swapNotificationSocket.subscribe('GWALLET', handler);
		const onMessage = captureHandler();

		stop();

		expect(stopSocket).toHaveBeenCalledTimes(1);
		// Even a late frame must not reach the listener.
		onMessage({ type: 'atomic-swap-executed', proposalId: 'swap_4' });
		expect(handler).not.toHaveBeenCalled();
	});

	it('does not subscribe without a wallet address', () => {
		const stop = swapNotificationSocket.subscribe('', vi.fn());
		expect(mockSubscribe).not.toHaveBeenCalled();
		expect(() => stop()).not.toThrow();
	});
});
