import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MockSocketServer } from '@/test/mockSocketServer';
import { BadgeEventSocket } from '../badgeEvents.service';
import { KeySplitEventService } from '../keySplitEvents.service';
import { KeyPriceSocket } from '../realtime.service';
import {
	getReconnectDelay,
	HIDDEN_PAUSE_DELAY_MS,
	RECONNECT_BASE_DELAY_MS,
	RECONNECT_MAX_DELAY_MS,
	resolveSocketUrl,
	SocketClient,
} from '../socketClient';

const URL_A = 'wss://test.example/a';
const URL_B = 'wss://test.example/b';

function setOnline(isOnline: boolean): void {
	vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
	window.dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
}

function setVisibility(state: DocumentVisibilityState): void {
	vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
	document.dispatchEvent(new Event('visibilitychange'));
}

describe('SocketClient (#1534)', () => {
	let server: MockSocketServer;
	let client: SocketClient;

	beforeEach(() => {
		vi.useFakeTimers();
		server = new MockSocketServer();
		client = server.createClient();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	describe('sharing', () => {
		it('opens one connection per endpoint and delivers to every subscriber', () => {
			const first = vi.fn();
			const second = vi.fn();
			client.subscribe(URL_A, { onMessage: first });
			client.subscribe(URL_A, { onMessage: second });
			client.subscribe(URL_B, { onMessage: vi.fn() });

			expect(server.sockets.map(socket => socket.url)).toEqual([
				URL_A,
				URL_B,
			]);
			server.sockets[0].open();
			server.sockets[0].emit({ n: 1 });
			expect(first).toHaveBeenCalledWith({ n: 1 });
			expect(second).toHaveBeenCalledWith({ n: 1 });
		});

		it('puts every feed of one endpoint on the same connection', () => {
			const prices = new KeyPriceSocket(URL_A, client);
			const badges = new BadgeEventSocket(URL_A, client);
			const splits = new KeySplitEventService(URL_A, client);
			const onSplit = vi.fn();
			const onAnySplit = vi.fn();

			prices.subscribe('key-1', vi.fn());
			badges.subscribe('0xabc', vi.fn());
			splits.subscribe('key-1', onSplit);
			splits.subscribe('*', onAnySplit);

			expect(server.sockets).toHaveLength(1);
			server.latest.open();
			expect(server.latest.topics).toEqual(['key:key-1', 'wallet:0xabc']);

			server.latest.emit({
				type: 'SplitExecuted',
				data: { keyId: 'key-1', ratio: 2 },
			});
			expect(onSplit).toHaveBeenCalledTimes(1);
			expect(onAnySplit).toHaveBeenCalledTimes(1);
		});

		it('treats equivalent spellings of a URL as one endpoint', () => {
			client.subscribe('wss://test.example', { onMessage: vi.fn() });
			client.subscribe(' https://TEST.example/ ', { onMessage: vi.fn() });
			expect(server.sockets).toHaveLength(1);
		});

		it('keeps a topic until its last subscriber leaves', () => {
			const options = { topic: 't', onMessage: vi.fn() };
			const leaveFirst = client.subscribe(URL_A, options);
			const leaveSecond = client.subscribe(URL_A, options);
			client.subscribe(URL_A, { onMessage: vi.fn() });
			server.latest.open();
			expect(server.latest.sent).toHaveLength(1);

			leaveFirst();
			leaveFirst(); // Idempotent: must not release the other subscriber.
			expect(server.latest.topics).toEqual(['t']);

			leaveSecond();
			expect(server.latest.topics).toEqual([]);
		});

		it('isolates a throwing subscriber from the others', () => {
			const logged = vi.spyOn(console, 'error').mockReturnValue(undefined);
			const healthy = vi.fn();
			client.subscribe(URL_A, {
				onMessage: () => {
					throw new Error('boom');
				},
			});
			client.subscribe(URL_A, { onMessage: healthy });
			server.latest.open();
			server.latest.emit({});

			expect(healthy).toHaveBeenCalledTimes(1);
			expect(logged).toHaveBeenCalled();
		});
	});

	describe('reconnecting', () => {
		it('restores subscriptions and delivery after a drop', () => {
			const onMessage = vi.fn();
			client.subscribe(URL_A, { topic: 'one', onMessage });
			client.subscribe(URL_A, { topic: 'two', onMessage: vi.fn() });
			server.latest.open();
			server.latest.drop();
			expect(client.getStatus(URL_A)).toBe('reconnecting');

			vi.advanceTimersByTime(RECONNECT_BASE_DELAY_MS);
			expect(server.sockets).toHaveLength(2);
			server.latest.open();
			expect(client.getStatus(URL_A)).toBe('connected');
			expect(server.latest.topics).toEqual(['one', 'two']);

			server.latest.emit({ back: true });
			expect(onMessage).toHaveBeenCalledWith({ back: true });
		});

		it('does not open early when someone subscribes during backoff', () => {
			client.subscribe(URL_A, { onMessage: vi.fn() });
			server.latest.open();
			server.latest.drop();
			client.subscribe(URL_A, { topic: 'late', onMessage: vi.fn() });
			expect(server.sockets).toHaveLength(1);

			vi.advanceTimersByTime(RECONNECT_MAX_DELAY_MS);
			expect(server.sockets).toHaveLength(2);
			server.latest.open();
			expect(server.latest.topics).toEqual(['late']);
		});

		it('backs off further on each failure and resets once connected', () => {
			client.subscribe(URL_A, { onMessage: vi.fn() });
			server.latest.drop();
			vi.advanceTimersByTime(RECONNECT_BASE_DELAY_MS);
			server.latest.drop();
			vi.advanceTimersByTime(RECONNECT_BASE_DELAY_MS);
			expect(server.sockets).toHaveLength(2);
			vi.advanceTimersByTime(RECONNECT_BASE_DELAY_MS);
			expect(server.sockets).toHaveLength(3);

			server.latest.open();
			server.latest.drop();
			vi.advanceTimersByTime(RECONNECT_BASE_DELAY_MS);
			expect(server.sockets).toHaveLength(4);
		});

		it('jitters between half and all of a capped exponential delay', () => {
			expect(getReconnectDelay(0, 0)).toBe(RECONNECT_BASE_DELAY_MS / 2);
			expect(getReconnectDelay(0, 1)).toBe(RECONNECT_BASE_DELAY_MS);
			expect(getReconnectDelay(2, 1)).toBe(RECONNECT_BASE_DELAY_MS * 4);
			expect(getReconnectDelay(50, 1)).toBe(RECONNECT_MAX_DELAY_MS);
		});

		it('retries when the socket cannot be constructed', () => {
			let attempts = 0;
			const flaky = new SocketClient({
				createWebSocket: url => {
					attempts += 1;
					if (attempts === 1) throw new Error('refused');
					return server.connect(url);
				},
			});
			const unsubscribe = flaky.subscribe(URL_A, { onMessage: vi.fn() });
			expect(flaky.getStatus(URL_A)).toBe('reconnecting');
			vi.advanceTimersByTime(RECONNECT_BASE_DELAY_MS);
			expect(server.sockets).toHaveLength(1);
			unsubscribe();
		});
	});

	describe('cleanup', () => {
		it('closes the idle socket and removes every listener', () => {
			const windowAdd = vi.spyOn(window, 'addEventListener');
			const windowRemove = vi.spyOn(window, 'removeEventListener');
			const documentAdd = vi.spyOn(document, 'addEventListener');
			const documentRemove = vi.spyOn(document, 'removeEventListener');

			const unsubscribe = client.subscribe(URL_A, { onMessage: vi.fn() });
			const socket = server.latest;
			socket.open();
			unsubscribe();

			expect(socket.closed).toBe(true);
			expect(socket.onmessage).toBeNull();
			expect(socket.onclose).toBeNull();
			expect(windowAdd).toHaveBeenCalledTimes(2);
			expect(windowRemove.mock.calls).toEqual(windowAdd.mock.calls);
			expect(documentAdd).toHaveBeenCalledTimes(1);
			expect(documentRemove.mock.calls).toEqual(documentAdd.mock.calls);
			expect(vi.getTimerCount()).toBe(0);
		});

		it('cancels a pending reconnect with the last subscriber', () => {
			const unsubscribe = client.subscribe(URL_A, { onMessage: vi.fn() });
			server.latest.drop();
			unsubscribe();
			vi.advanceTimersByTime(RECONNECT_MAX_DELAY_MS);
			expect(server.sockets).toHaveLength(1);
			expect(client.getStatus(URL_A)).toBe('disabled');
		});

		it('does not connect for status observers alone', () => {
			const listener = vi.fn();
			const stop = client.subscribeStatus(URL_A, listener);
			expect(server.sockets).toHaveLength(0);

			client.subscribe(URL_A, { onMessage: vi.fn() });
			server.latest.open();
			expect(listener.mock.calls.flat()).toEqual([
				'disabled',
				'connecting',
				'connected',
			]);

			stop();
			server.latest.drop();
			expect(listener).toHaveBeenCalledTimes(3);
		});
	});

	describe('pausing', () => {
		it('closes while offline and resumes with its topics', () => {
			client.subscribe(URL_A, { topic: 't', onMessage: vi.fn() });
			server.latest.open();

			setOnline(false);
			expect(server.live).toHaveLength(0);
			expect(client.getStatus(URL_A)).toBe('paused');
			vi.advanceTimersByTime(RECONNECT_MAX_DELAY_MS * 2);
			expect(server.sockets).toHaveLength(1);

			setOnline(true);
			expect(server.sockets).toHaveLength(2);
			server.latest.open();
			expect(server.latest.topics).toEqual(['t']);
		});

		it('closes a hidden tab only after the grace period', () => {
			client.subscribe(URL_A, {
				pauseWhenHidden: true,
				onMessage: vi.fn(),
			});
			server.latest.open();

			setVisibility('hidden');
			vi.advanceTimersByTime(HIDDEN_PAUSE_DELAY_MS - 1);
			setVisibility('visible');
			vi.advanceTimersByTime(HIDDEN_PAUSE_DELAY_MS);
			expect(server.live).toHaveLength(1);

			setVisibility('hidden');
			vi.advanceTimersByTime(HIDDEN_PAUSE_DELAY_MS);
			expect(server.live).toHaveLength(0);
			expect(client.getStatus(URL_A)).toBe('paused');

			setVisibility('visible');
			expect(server.live).toHaveLength(1);
		});

		it('drops only pausable topics when others still need the socket', () => {
			client.subscribe(URL_A, {
				topic: 'ticks',
				pauseWhenHidden: true,
				onMessage: vi.fn(),
			});
			client.subscribe(URL_A, { topic: 'alerts', onMessage: vi.fn() });
			server.latest.open();

			setVisibility('hidden');
			vi.advanceTimersByTime(HIDDEN_PAUSE_DELAY_MS);
			expect(server.sockets).toHaveLength(1);
			expect(server.latest.topics).toEqual(['alerts']);

			setVisibility('visible');
			expect(server.latest.topics).toEqual(['alerts', 'ticks']);
		});
	});

	it('resolves endpoints to absolute WebSocket URLs', () => {
		expect(resolveSocketUrl('/api/ws/prices')).toBe(
			`${window.location.origin.replace(/^http/, 'ws')}/api/ws/prices`
		);
		expect(resolveSocketUrl('mailto:a@b.c')).toBeNull();
		expect(resolveSocketUrl('  ')).toBeNull();
	});
});
