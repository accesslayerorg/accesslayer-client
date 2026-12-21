import { env } from '@/utils/env.utils';
import { BADGE_CATALOG, type WalletBadgeType } from '@/utils/walletBadges.utils';
import {
	socketClient,
	type SocketClient,
	type SocketStatus,
} from './socketClient';

/**
 * Wallet-scoped realtime badge events (#1222).
 *
 * The backend broadcasts `BadgeMinted` events for creator-key holders over the
 * app's WebSocket. This module owns the subscription for the connected wallet
 * and fans incoming events out to listeners.
 *
 * Subscriptions use the `wallet:<address>` topic namespace and share the
 * endpoint's connection with the other realtime feeds through `socketClient`
 * (#1534).
 */

/** A badge mint event for one wallet. */
export interface BadgeMintedEvent {
	/** Wallet the badge was minted for. */
	wallet: string;
	/** Badge that was earned. */
	badgeType: WalletBadgeType;
	/** ISO timestamp of the mint. */
	earnedAt: string;
}

export type BadgeMintedHandler = (event: BadgeMintedEvent) => void;

/** Connection lifecycle exposed to the UI. */
export type BadgeSocketStatus = SocketStatus;

type UnknownRecord = Record<string, unknown>;

/** Badge types the client knows how to render. */
const KNOWN_BADGE_TYPES = new Set<string>(
	BADGE_CATALOG.map(badge => badge.id)
);

function asRecord(value: unknown): UnknownRecord {
	return typeof value === 'object' && value !== null
		? (value as UnknownRecord)
		: {};
}

function firstString(...values: unknown[]): string | null {
	for (const value of values) {
		if (typeof value === 'string' && value.trim() !== '') {
			return value.trim();
		}
	}
	return null;
}

function normalizeTimestamp(value: unknown): string {
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Date.parse(value);
		if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
	}

	const numeric = typeof value === 'number' ? value : Number(value);
	if (Number.isFinite(numeric)) {
		// Unix seconds are occasionally broadcast instead of milliseconds.
		const ms = numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
		const date = new Date(ms);
		if (!Number.isNaN(date.getTime())) return date.toISOString();
	}

	return new Date().toISOString();
}

/**
 * Resolves the badge type of an event.
 *
 * The badge can be named explicitly (`badgeType`, `badge`, `badgeId`) or, for
 * flat frames, by the frame type itself. Unknown types are ignored so a new
 * server-side badge never breaks the client.
 */
function resolveBadgeType(
	raw: UnknownRecord,
	envelope: UnknownRecord
): WalletBadgeType | null {
	const candidates = [
		raw.badgeType,
		raw.badge_type,
		raw.badgeId,
		raw.badge_id,
		raw.badge,
		envelope.badgeType,
		envelope.badge_type,
		raw.type,
		envelope.type,
	];

	for (const candidate of candidates) {
		if (
			typeof candidate === 'string' &&
			KNOWN_BADGE_TYPES.has(candidate)
		) {
			return candidate as WalletBadgeType;
		}
	}

	return null;
}

/**
 * Normalizes an incoming WebSocket frame into a {@link BadgeMintedEvent}.
 *
 * Accepts flat payloads as well as `{ type, data }` event envelopes and the
 * handful of field aliases the feed has used so far. Returns `null` for frames
 * that don't describe a usable badge mint (no wallet, or a badge type the
 * client cannot render).
 */
export function normalizeBadgeMintedEvent(
	value: unknown
): BadgeMintedEvent | null {
	const envelope = asRecord(value);
	const raw = asRecord(envelope.data ?? envelope);

	const wallet = firstString(
		raw.wallet,
		raw.walletAddress,
		raw.wallet_address,
		raw.address,
		raw.owner,
		raw.recipient
	);
	if (!wallet) return null;

	const badgeType = resolveBadgeType(raw, envelope);
	if (!badgeType) return null;

	return {
		wallet,
		badgeType,
		earnedAt: normalizeTimestamp(
			raw.earnedAt ?? raw.earned_at ?? raw.mintedAt ?? raw.timestamp ?? raw.createdAt
		),
	};
}

/** Wallet-scoped badge events on the app's shared connection. */
export class BadgeEventSocket {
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

	get currentStatus(): BadgeSocketStatus {
		return this.client.getStatus(this.url);
	}

	/**
	 * Subscribes `handler` to badge events for `wallet`. Returns the
	 * unsubscribe fn.
	 */
	subscribe(wallet: string, handler: BadgeMintedHandler): () => void {
		if (!wallet) return () => {};
		// Compared case-insensitively so an event that reports a checksummed
		// address still reaches the subscriber; the original address is kept for
		// the wire protocol.
		const key = wallet.toLowerCase();
		return this.client.subscribe(this.url, {
			topic: `wallet:${wallet}`,
			onMessage: data => {
				const event = normalizeBadgeMintedEvent(data);
				if (event?.wallet.toLowerCase() === key) handler(event);
			},
		});
	}
}

/**
 * App-wide singleton. Disabled (no-op) until `VITE_WEBSOCKET_URL` is set.
 */
export const badgeEventSocket = new BadgeEventSocket(env.VITE_WEBSOCKET_URL);
