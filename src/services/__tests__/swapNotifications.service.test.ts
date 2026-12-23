import { describe, expect, it, vi } from 'vitest';
import {
	SwapNotificationSocket,
	normalizeSwapNotification,
} from '../swapNotifications.service';
import type { SocketClient } from '../socketClient';

function makeFakeClient() {
	const subscribe = vi.fn(() => vi.fn());
	const client = {
		canConnect: vi.fn(() => true),
		getStatus: vi.fn(() => 'open'),
		subscribe,
	} as unknown as SocketClient;

	return { client, subscribe };
}

describe('normalizeSwapNotification (#1650)', () => {
	it('reads a proposed swap event', () => {
		expect(
			normalizeSwapNotification({
				type: 'SWAP_PROPOSED',
				proposalId: 'swap_1',
			})
		).toEqual({
			type: 'SWAP_PROPOSED',
			proposalId: 'swap_1',
		});
	});

	it('accepts snake_case proposal ids and lowercase types', () => {
		expect(
			normalizeSwapNotification({
				type: 'swap_rejected',
				proposal_id: 'swap_2',
			})
		).toEqual({ type: 'SWAP_REJECTED', proposalId: 'swap_2' });
	});

	it('unwraps a nested data payload', () => {
		expect(
			normalizeSwapNotification({
				data: { type: 'SWAP_PROPOSED', id: 'swap_3' },
			})
		).toEqual({ type: 'SWAP_PROPOSED', proposalId: 'swap_3' });
	});

	it('ignores unrelated events on the shared connection', () => {
		expect(
			normalizeSwapNotification({ keyId: 'ada', priceStroops: 10_000_000 })
		).toBeNull();
		expect(normalizeSwapNotification({ type: 'SWAP_PROPOSED' })).toBeNull();
		expect(normalizeSwapNotification(null)).toBeNull();
		expect(normalizeSwapNotification('nope')).toBeNull();
	});
});

describe('SwapNotificationSocket (#1650)', () => {
	it('subscribes on the wallet topic and forwards swap events only', () => {
		const { client, subscribe } = makeFakeClient();
		const socket = new SwapNotificationSocket('wss://example.test', client);
		const handler = vi.fn();

		socket.subscribeWallet('GABC', handler);

		expect(subscribe).toHaveBeenCalledTimes(1);
		const [url, options] = subscribe.mock.calls[0] as unknown as [
			string,
			{ topic: string; onMessage: (data: unknown) => void },
		];
		expect(url).toBe('wss://example.test');
		expect(options.topic).toBe('wallet:GABC');

		options.onMessage({ type: 'SWAP_PROPOSED', proposalId: 'swap_9' });
		options.onMessage({ keyId: 'ada', priceStroops: 1 });

		expect(handler).toHaveBeenCalledExactlyOnceWith({
			type: 'SWAP_PROPOSED',
			proposalId: 'swap_9',
		});
	});

	it('is a no-op without a wallet address', () => {
		const { client, subscribe } = makeFakeClient();
		const socket = new SwapNotificationSocket('wss://example.test', client);

		const unsubscribe = socket.subscribeWallet('', vi.fn());

		expect(subscribe).not.toHaveBeenCalled();
		expect(() => unsubscribe()).not.toThrow();
	});
});
