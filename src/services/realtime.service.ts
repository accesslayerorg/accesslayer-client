import { env } from '@/utils/env.utils';
import {
	socketClient,
	type SocketClient,
	type SocketStatus,
} from './socketClient';

/**
 * Real-time key-price feed (#1115).
 *
 * The backend broadcasts post-trade price ticks for creator keys; this module
 * normalizes them and fans them out to per-key subscribers. The connection
 * itself (sharing, reconnects, pausing) belongs to `socketClient` (#1534).
 *
 * Degradation is deliberate: when `VITE_WEBSOCKET_URL` is unset (or the
 * runtime has no `WebSocket`, e.g. older test environments) the socket never
 * opens and `subscribe` returns a no-op — every consumer simply keeps showing
 * polled data, which stays the source of truth for history and stats.
 */

/** A single post-trade price tick for one creator key. */
export interface KeyPriceUpdate {
	/** Creator key this update belongs to. */
	keyId: string;
	/** Post-trade key price in stroops. */
	priceStroops: number;
	/** ISO timestamp of the trade that produced the update. */
	timestamp: string;
	/** Rolling 24h traded volume in stroops, when the server reports it. */
	volume24hStroops?: number | null;
	/** 24h price change percentage, when the server reports it. */
	change24h?: number | null;
}

export type KeyPriceUpdateHandler = (update: KeyPriceUpdate) => void;

/** A single live swap event for one creator key. */
export interface KeySwapEvent {
	id: string;
	keyId: string;
	type: 'buy' | 'sell';
	quantity: number;
	price?: number;
	walletAddress: string;
	/** Unix milliseconds. */
	timestamp: number;
	transactionHash?: string | null;
}

export type KeySwapEventHandler = (event: KeySwapEvent) => void;

/** Connection lifecycle exposed to the UI for the "Live" indicator. */
export type KeyPriceSocketStatus = SocketStatus;

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
	return typeof value === 'object' && value !== null
		? (value as UnknownRecord)
		: {};
}

function toFiniteNumber(value: unknown): number | null {
	if (value == null || value === '') return null;
	const parsed = typeof value === 'number' ? value : Number(value);
	return Number.isFinite(parsed) ? parsed : null;
}

function normalizeTimestamp(value: unknown): string {
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Date.parse(value);
		if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
	}

	const numeric = toFiniteNumber(value);
	if (numeric != null) {
		// Unix seconds are occasionally broadcast instead of milliseconds.
		const ms = numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
		const date = new Date(ms);
		if (!Number.isNaN(date.getTime())) return date.toISOString();
	}

	return new Date().toISOString();
}

/**
 * Normalizes an incoming WebSocket frame into a `KeyPriceUpdate`.
 *
 * Accepts flat payloads as well as `{ type, data }` event envelopes and the
 * handful of field aliases the feed has used so far. Returns `null` for
 * frames that don't describe a usable tick (missing key, unusable price).
 */
export function normalizeKeyPriceUpdate(value: unknown): KeyPriceUpdate | null {
	const envelope = asRecord(value);
	const raw = asRecord(envelope.data ?? envelope);

	const keyId = raw.keyId ?? raw.key_id ?? raw.creatorId ?? raw.creator_id;
	const priceStroops = toFiniteNumber(
		raw.priceStroops ?? raw.price_stroops ?? raw.price
	);

	if (
		typeof keyId !== 'string' ||
		keyId.trim() === '' ||
		priceStroops == null ||
		priceStroops <= 0
	) {
		return null;
	}

	return {
		keyId,
		priceStroops,
		timestamp: normalizeTimestamp(
			raw.timestamp ?? raw.createdAt ?? raw.created_at ?? raw.tradedAt
		),
		volume24hStroops: toFiniteNumber(
			raw.volume24hStroops ?? raw.volume24h_stroops ?? raw.volume24h
		),
		change24h: toFiniteNumber(raw.change24h ?? raw.change_24h),
	};
}

/**
 * Normalizes an incoming WebSocket frame into a `KeySwapEvent`. Returns `null`
 * for frames that are not swap events (e.g. price-only ticks).
 */
export function normalizeKeySwapEvent(value: unknown): KeySwapEvent | null {
	const envelope = asRecord(value);
	const isSwapEnvelope =
		envelope.type === 'swap' || envelope.type === 'trade' || envelope.event === 'swap';
	if (!isSwapEnvelope && envelope.data == null) return null;
	const raw = asRecord(envelope.data ?? envelope);

	const keyId = raw.keyId ?? raw.key_id ?? raw.creatorId ?? raw.creator_id;
	if (typeof keyId !== 'string' || keyId.trim() === '') return null;

	const rawSide = String(raw.tradeType ?? raw.type ?? raw.side ?? '').toLowerCase();
	if (rawSide !== 'buy' && rawSide !== 'sell') return null;

	const quantity = toFiniteNumber(raw.quantity ?? raw.amount ?? raw.shares) ?? 0;
	const price = toFiniteNumber(raw.price ?? raw.pricePerKey ?? raw.price_per_key);
	const walletAddress = String(
		raw.walletAddress ?? raw.wallet_address ?? raw.traderAddress ?? raw.wallet ?? raw.trader ?? 'Unknown wallet'
	);
	const txHash = raw.transactionHash ?? raw.transaction_hash ?? raw.txHash ?? raw.hash;
	const transactionHash = typeof txHash === 'string' ? txHash : null;

	const tsRaw = raw.timestamp ?? raw.createdAt ?? raw.created_at ?? raw.tradedAt;
	const timestampMs = Date.parse(normalizeTimestamp(tsRaw));

	const id = String(
		raw.id ?? raw.tradeId ?? raw.trade_id ?? transactionHash ?? `${keyId}-${timestampMs}-${rawSide}-${quantity}`
	);

	return {
		id,
		keyId,
		type: rawSide,
		quantity,
		price: price ?? undefined,
		walletAddress,
		timestamp: timestampMs,
		transactionHash,
	};
}

export class KeyPriceSocket {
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

	get currentStatus(): KeyPriceSocketStatus {
		return this.client.getStatus(this.url);
	}

	/**
	 * Subscribes `handler` to price ticks for `keyId`. Ticks lapse while the tab
	 * is hidden, as the next one supersedes them. Returns the unsubscribe fn.
	 */
	subscribe(keyId: string, handler: KeyPriceUpdateHandler): () => void {
		if (!keyId) return () => {};
		return this.client.subscribe(this.url, {
			topic: `key:${keyId}`,
			pauseWhenHidden: true,
			onMessage: data => {
				const update = normalizeKeyPriceUpdate(data);
				if (update?.keyId === keyId) handler(update);
			},
		});
	}

	/**
	 * Subscribes `handler` to live swap events for `keyId`. Shares the same
	 * connection and server-side topic as price ticks. Returns the unsubscribe fn.
	 */
	subscribeSwaps(keyId: string, handler: KeySwapEventHandler): () => void {
		if (!keyId) return () => {};
		return this.client.subscribe(this.url, {
			topic: `key:${keyId}`,
			onMessage: data => {
				const swap = normalizeKeySwapEvent(data);
				if (swap?.keyId === keyId) handler(swap);
			},
		});
	}

	/** Notifies `listener` of the current status and every transition. */
	subscribeStatus(
		listener: (status: KeyPriceSocketStatus) => void
	): () => void {
		return this.client.subscribeStatus(this.url, listener);
	}
}

/**
 * App-wide singleton. Disabled (no-op) until `VITE_WEBSOCKET_URL` is set.
 */
export const keyPriceSocket = new KeyPriceSocket(env.VITE_WEBSOCKET_URL);
