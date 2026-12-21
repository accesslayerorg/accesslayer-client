import { BaseApiService, type APIResponse } from './api.service';

/** Default nonce time-to-live in seconds (5 minutes). */
export const DEFAULT_NONCE_TTL_SECONDS = 5 * 60;

export interface TradeNonceData {
	nonce: string;
	ttlSeconds: number;
	expiresAt: number;
	wallet: string;
}

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
	return typeof value === 'object' && value !== null
		? (value as UnknownRecord)
		: {};
}

function parsePositiveSeconds(value: unknown): number | null {
	if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
		return Math.floor(value);
	}
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		if (Number.isFinite(parsed) && parsed > 0) {
			return Math.floor(parsed);
		}
	}
	return null;
}

function parseExpiresAtMs(value: unknown): number | null {
	if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
		// Support both Unix seconds and Unix milliseconds.
		return value < 1_000_000_000_000 ? value * 1_000 : value;
	}
	if (typeof value === 'string' && value.trim() !== '') {
		const numeric = Number(value);
		if (Number.isFinite(numeric) && numeric > 0) {
			return parseExpiresAtMs(numeric);
		}
		const parsedDate = new Date(value).getTime();
		if (Number.isFinite(parsedDate) && parsedDate > 0) {
			return parsedDate;
		}
	}
	return null;
}

/**
 * Normalizes the payload returned by GET /nonce/:wallet.
 * Falls back to a 5-minute TTL when the server omits ttl/expiresAt fields.
 */
export function normalizeNonceResponse(
	raw: unknown,
	wallet: string,
	nowMs = Date.now()
): TradeNonceData {
	const envelope = asRecord(raw);
	const inner =
		envelope.data !== undefined &&
		typeof envelope.data === 'object' &&
		envelope.data !== null
			? asRecord(envelope.data)
			: envelope;

	const rawNonce = inner.nonce ?? envelope.nonce;
	const nonce =
		typeof rawNonce === 'string'
			? rawNonce.trim()
			: typeof rawNonce === 'number' && Number.isFinite(rawNonce)
				? String(rawNonce)
				: '';

	if (!nonce) {
		throw new Error('Invalid nonce response from server.');
	}

	const explicitTtl =
		parsePositiveSeconds(inner.ttlSeconds) ??
		parsePositiveSeconds(inner.ttl) ??
		parsePositiveSeconds(inner.expiresIn) ??
		parsePositiveSeconds(inner.expires_in);

	const explicitExpiresAt =
		parseExpiresAtMs(inner.expiresAt) ?? parseExpiresAtMs(inner.expires_at);

	let ttlSeconds: number;
	let expiresAt: number;

	if (explicitTtl != null) {
		ttlSeconds = explicitTtl;
		expiresAt = explicitExpiresAt ?? nowMs + explicitTtl * 1_000;
	} else if (explicitExpiresAt != null) {
		ttlSeconds = Math.max(1, Math.ceil((explicitExpiresAt - nowMs) / 1_000));
		expiresAt = explicitExpiresAt;
	} else {
		ttlSeconds = DEFAULT_NONCE_TTL_SECONDS;
		expiresAt = nowMs + DEFAULT_NONCE_TTL_SECONDS * 1_000;
	}

	return {
		nonce,
		ttlSeconds,
		expiresAt,
		wallet,
	};
}

class NonceService extends BaseApiService {
	/**
	 * Fetches a fresh single-use signing nonce for the given wallet address
	 * from GET /nonce/:wallet.
	 */
	async getNonce(wallet: string): Promise<TradeNonceData> {
		const trimmed = wallet.trim();
		if (!trimmed) {
			throw new Error(
				'Wallet address is required to fetch a signing nonce.'
			);
		}
		try {
			const response = await this.api.get<APIResponse<unknown> | unknown>(
				`/nonce/${encodeURIComponent(trimmed)}`
			);
			return normalizeNonceResponse(response.data, trimmed);
		} catch (error) {
			throw this.handleError(error);
		}
	}
}

export const nonceService = new NonceService();

export function fetchWalletNonce(wallet: string): Promise<TradeNonceData> {
	return nonceService.getNonce(wallet);
}
