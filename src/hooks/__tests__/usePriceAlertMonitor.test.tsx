import { act, renderHook } from '@testing-library/react';
import toast from 'react-hot-toast';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePriceAlertMonitor } from '../usePriceAlertMonitor';
import { usePriceAlerts } from '../usePriceAlerts';
import type { MockSocketServer } from '@/test/mockSocketServer';

const mock = vi.hoisted(() => ({ server: null as unknown as MockSocketServer }));

vi.mock('@/services/socketClient', async importOriginal => {
	const actual =
		await importOriginal<typeof import('@/services/socketClient')>();
	return {
		...actual,
		socketClient: new actual.SocketClient({
			createWebSocket: url => mock.server.connect(url),
		}),
	};
});

describe('usePriceAlertMonitor (#1534)', () => {
	beforeEach(async () => {
		const { MockSocketServer } = await import('@/test/mockSocketServer');
		mock.server = new MockSocketServer();
		usePriceAlerts.setState({ alerts: [] });
	});

	it('shares one socket between mounts and closes it with the last', () => {
		const app = renderHook(() => usePriceAlertMonitor());
		const page = renderHook(() => usePriceAlertMonitor());
		expect(mock.server.sockets).toHaveLength(1);
		expect(mock.server.latest.url).toMatch(/^wss?:\/\/.*\/ws\/prices$/);

		act(() => mock.server.latest.open());
		expect(app.result.current.isConnected).toBe(true);
		expect(page.result.current.isConnected).toBe(true);

		page.unmount();
		expect(mock.server.latest.closed).toBe(false);
		app.unmount();
		expect(mock.server.latest.closed).toBe(true);
	});

	it('fires an alert when a price crosses its threshold', () => {
		const shown = vi.spyOn(toast, 'custom').mockReturnValue('id');
		usePriceAlerts.setState({
			alerts: [
				{
					id: 'alert-1',
					creatorId: 'key-1',
					direction: 'above',
					thresholdStroops: 100,
				},
			] as unknown as ReturnType<typeof usePriceAlerts.getState>['alerts'],
		});
		const { unmount } = renderHook(() => usePriceAlertMonitor());
		act(() => mock.server.latest.open());

		act(() => mock.server.latest.emit({ creatorId: 'key-1', priceStroops: 99 }));
		expect(shown).not.toHaveBeenCalled();
		act(() => mock.server.latest.emit({ creatorId: 'key-1', priceStroops: 100 }));
		expect(shown).toHaveBeenCalledTimes(1);
		unmount();
	});

	it('does not fire a paused alert', () => {
		const shown = vi.spyOn(toast, 'custom').mockReturnValue('id');
		shown.mockClear();
		usePriceAlerts.setState({
			alerts: [
				{
					id: 'alert-1',
					creatorId: 'key-1',
					direction: 'above',
					thresholdStroops: 100,
					active: false,
				},
			] as unknown as ReturnType<typeof usePriceAlerts.getState>['alerts'],
		});
		const { unmount } = renderHook(() => usePriceAlertMonitor());
		act(() => mock.server.latest.open());
		act(() =>
			mock.server.latest.emit({ creatorId: 'key-1', priceStroops: 150 })
		);
		expect(shown).not.toHaveBeenCalled();
		unmount();
	});
});
