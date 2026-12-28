import { env } from '@/utils/env.utils';
import { socketClient, type SocketClient } from './socketClient';

/**
 * Wallet-addressed swap notifications (#1650).
 *
 * The backend notifies the counterparty of a newly proposed atomic swap on a
 * `wallet:<address>` topic. This module subscribes to that topic and normalizes
 * the payloads so the UI can react (toast + refetch pending proposals).
 *
 * Like the price feed, it degrades to a no-op when `VITE_WEBSOCKET_URL` is not
 * configured: polled proposal data remains the source of truth.
 */

export type SwapNotificationType = 'SWAP_PROPOSED' | 'SWAP_REJECTED';

export interface SwapNotificationEvent {
	/** Event kind. */
	type: SwapNotificationType;
	/** Proposal the notification refers to. */
	proposalId: string;
}

export type SwapNotificationHandler = (event: SwapNotificationEvent) => void;

const SWAP_NOTIFICATION_TYPES: readonly string[] = [
	'SWAP_PROPOSED',
	'SWAP_REJECTED',
];

function asRecord(value: unknown): Record<string, unknown> {
	return typeof value === 'object' && value !== null
		? (value as Record<string, unknown>)
		: {};
}

/**
 * Normalizes a raw socket payload into a swap notification, or null when the
 * payload is not a swap event (price ticks share the connection and are
 * dropped here).
 */
export function normalizeSwapNotification(
	value: unknown
): SwapNotificationEvent | null {
	const record = asRecord(value);
	const payload = asRecord(record.data ?? record.payload ?? value);

	const rawType = String(payload.type ?? payload.event ?? '').toUpperCase();
	const type = SWAP_NOTIFICATION_TYPES.includes(rawType)
		? (rawType as SwapNotificationType)
		: null;
	if (!type) return null;

	const proposalId = String(
		payload.proposalId ?? payload.proposal_id ?? payload.id ?? ''
	).trim();
	if (!proposalId) return null;

	return { type, proposalId };
}

export class SwapNotificationSocket {
	private readonly url: string | null;
	private readonly client: SocketClient;

	constructor(url?: string | null, client: SocketClient = socketClient) {
		this.url = url?.trim() || null;
		this.client = client;
	}

	/** Whether the socket is configured and can ever connect. */
	get isEnabled(): boolean {
		return this.client.canConnect(this.url);
	}

	/**
	 * Subscribes `handler` to swap notifications addressed to `wallet`.
	 * Returns the unsubscribe function.
	 */
	subscribeWallet(
		wallet: string,
		handler: SwapNotificationHandler
	): () => void {
		if (!wallet) return () => {};
		return this.client.subscribe(this.url, {
			topic: `wallet:${wallet}`,
			pauseWhenHidden: true,
			onMessage: data => {
				const event = normalizeSwapNotification(data);
				if (event) handler(event);
			},
		});
	}
}

/** App-wide singleton. Disabled (no-op) until `VITE_WEBSOCKET_URL` is set. */
export const swapNotificationSocket = new SwapNotificationSocket(
	env.VITE_WEBSOCKET_URL
);
