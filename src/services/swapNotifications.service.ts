import { env } from '@/utils/env.utils';
import { socketClient, type SocketClient, type SocketStatus } from './socketClient';

/**
 * Wallet-scoped realtime atomic-swap events (#1650).
 *
 * The backend broadcasts proposal lifecycle events for a wallet so an open swap
 * page reflects an accept or cancel without waiting for the next poll. This
 * module owns the subscription and fans normalized events out to listeners;
 * the query invalidation itself lives in `useAtomicSwapNotifications`.
 *
 * Subscriptions use the `wallet:<address>` topic namespace and share the app's
 * single connection through `socketClient`, the same way the badge feed does.
 */

export type SwapNotificationKind =
	| 'proposal-created'
	| 'proposal-accepted'
	| 'proposal-cancelled'
	| 'swap-executed';

export interface SwapNotificationEvent {
	/** Proposal the event belongs to. */
	proposalId: string;
	kind: SwapNotificationKind;
	/** Wallet the event was scoped to, when the payload carries one. */
	wallet: string | null;
	/** ISO timestamp of the event, when the payload carries one. */
	occurredAt: string | null;
}

export type SwapNotificationHandler = (event: SwapNotificationEvent) => void;

/** Connection lifecycle exposed to the UI. */
export type SwapNotificationSocketStatus = SocketStatus;

type UnknownRecord = Record<string, unknown>;

/** Wire event names (and aliases) mapped onto the client's kinds. */
const EVENT_KIND_BY_TYPE: Record<string, SwapNotificationKind> = {
	'atomic-swap-proposal-created': 'proposal-created',
	'atomic-swap-proposal-accepted': 'proposal-accepted',
	'atomic-swap-proposal-cancelled': 'proposal-cancelled',
	'atomic-swap-proposal-expired': 'proposal-cancelled',
	'atomic-swap-executed': 'swap-executed',
};

function asRecord(value: unknown): UnknownRecord {
	return typeof value === 'object' && value !== null
		? (value as UnknownRecord)
		: {};
}

function firstString(...values: unknown[]): string | null {
	for (const value of values) {
		if (typeof value === 'string' && value.trim() !== '') return value.trim();
	}
	return null;
}

function normalizeTimestamp(value: unknown): string | null {
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Date.parse(value);
		if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
	}
	if (typeof value === 'number' && Number.isFinite(value)) {
		// Accept epoch seconds as well as milliseconds.
		const milliseconds = value < 1e12 ? value * 1000 : value;
		return new Date(milliseconds).toISOString();
	}
	return null;
}

/** Turns `AtomicSwapProposalAccepted` / `atomic_swap_proposal_accepted` into its kind. */
function resolveKind(...candidates: unknown[]): SwapNotificationKind | null {
	for (const candidate of candidates) {
		const raw = firstString(candidate);
		if (!raw) continue;
		const key = raw
			.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
			.replace(/[_\s]+/g, '-')
			.toLowerCase();
		const kind = EVENT_KIND_BY_TYPE[key];
		if (kind) return kind;
	}
	return null;
}

/**
 * Normalizes a socket frame into a swap notification, or null when the frame is
 * not a swap event at all.
 */
export function normalizeSwapNotificationEvent(
	value: unknown
): SwapNotificationEvent | null {
	const envelope = asRecord(value);
	const raw = asRecord(envelope.data ?? envelope);

	const kind = resolveKind(
		raw.type,
		raw.event,
		raw.eventType,
		raw.event_type,
		raw.status,
		envelope.type,
		envelope.event
	);
	if (!kind) return null;

	const proposalId = firstString(
		raw.proposalId,
		raw.proposal_id,
		raw.swapId,
		raw.swap_id,
		raw.id
	);
	if (!proposalId) return null;

	return {
		proposalId,
		kind,
		wallet: firstString(
			raw.wallet,
			raw.walletAddress,
			raw.wallet_address,
			raw.address,
			raw.owner,
			raw.recipient
		),
		occurredAt: normalizeTimestamp(
			raw.occurredAt ??
				raw.occurred_at ??
				raw.acceptedAt ??
				raw.accepted_at ??
				raw.cancelledAt ??
				raw.cancelled_at ??
				raw.timestamp ??
				raw.createdAt
		),
	};
}

/** Wallet-scoped swap events on the app's shared connection. */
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

	get currentStatus(): SwapNotificationSocketStatus {
		return this.client.getStatus(this.url);
	}

	/**
	 * Subscribes `handler` to swap events for `wallet`. Returns the
	 * unsubscribe fn.
	 */
	subscribe(wallet: string, handler: SwapNotificationHandler): () => void {
		if (!wallet) return () => {};
		// Compared case-insensitively so a checksummed address in the payload
		// still reaches the subscriber; the original address is kept on the wire.
		const key = wallet.toLowerCase();
		// A frame can arrive between `unsubscribe()` and the socket actually
		// dropping the listener, so deliveries are gated on this flag as well.
		let active = true;
		const unsubscribe = this.client.subscribe(this.url, {
			topic: `wallet:${wallet}`,
			onMessage: data => {
				if (!active) return;
				const event = normalizeSwapNotificationEvent(data);
				if (!event) return;
				if (event.wallet && event.wallet.toLowerCase() !== key) return;
				handler(event);
			},
		});

		return () => {
			if (!active) return;
			active = false;
			unsubscribe();
		};
	}
}

/**
 * App-wide singleton. Disabled (no-op) until `VITE_WEBSOCKET_URL` is set.
 */
export const swapNotificationSocket = new SwapNotificationSocket(
	env.VITE_WEBSOCKET_URL
);
