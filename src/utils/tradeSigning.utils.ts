import type { Signer } from '@/lib/signing/types';
import { ApiError } from '@/services/api.service';

export type SignedTradeAction = 'buy' | 'sell' | 'transfer';

export const TRADE_SIGNING_DOMAIN = 'accesslayer.trade' as const;
export const TRADE_SIGNING_VERSION = 1 as const;

export interface TradeSigningPayloadFields {
	domain: typeof TRADE_SIGNING_DOMAIN;
	version: typeof TRADE_SIGNING_VERSION;
	action: SignedTradeAction;
	wallet: string;
	creatorId: string;
	amount: number;
	nonce: string;
	issuedAt: string;
	recipient?: string;
	maxPriceStroops?: number | null;
	minPriceStroops?: number | null;
}

export interface BuildTradeSigningPayloadInput {
	action: SignedTradeAction;
	wallet: string;
	creatorId: string;
	amount: number;
	nonce: string;
	issuedAt?: string;
	recipient?: string;
	maxPriceStroops?: number | null;
	minPriceStroops?: number | null;
}

export interface SignedTradePayload {
	payload: TradeSigningPayloadFields;
	message: string;
	signature: string | null;
	nonce: string;
}

const STALE_NONCE_CODES = new Set([
	'STALE_NONCE',
	'NONCE_EXPIRED',
	'EXPIRED_NONCE',
	'INVALID_NONCE',
	'NONCE_REUSED',
	'NONCE_ALREADY_USED',
	'NONCE_MISMATCH',
]);

/**
 * Formats remaining nonce seconds as `MM:SS` (e.g., `05:00`, `00:42`).
 */
export function formatNonceCountdown(remainingSeconds: number): string {
	const safeSeconds = Math.max(0, Math.floor(remainingSeconds));
	const minutes = Math.floor(safeSeconds / 60);
	const seconds = safeSeconds % 60;
	return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Builds the deterministic trade payload and serialized message containing the
 * single-use nonce for wallet signing.
 */
export function buildTradeSigningPayload(
	input: BuildTradeSigningPayloadInput
): { payload: TradeSigningPayloadFields; message: string } {
	const nonce = input.nonce.trim();
	if (!nonce) {
		throw new Error('A valid signing nonce is required.');
	}

	const wallet = input.wallet.trim();
	if (!wallet) {
		throw new Error('A wallet address is required to build a trade payload.');
	}

	const payload: TradeSigningPayloadFields = {
		domain: TRADE_SIGNING_DOMAIN,
		version: TRADE_SIGNING_VERSION,
		action: input.action,
		wallet,
		creatorId: input.creatorId,
		amount: input.amount,
		nonce,
		issuedAt: input.issuedAt ?? new Date().toISOString(),
		...(input.recipient ? { recipient: input.recipient } : {}),
		...(input.maxPriceStroops != null
			? { maxPriceStroops: input.maxPriceStroops }
			: {}),
		...(input.minPriceStroops != null
			? { minPriceStroops: input.minPriceStroops }
			: {}),
	};

	return {
		payload,
		message: JSON.stringify(payload, null, 2),
	};
}

/**
 * Builds and signs a trade payload with the active signer when `signMessage`
 * is supported, always embedding the fetched nonce in the payload.
 */
export async function signTradePayload(
	input: BuildTradeSigningPayloadInput & { signer?: Signer | null }
): Promise<SignedTradePayload> {
	const { payload, message } = buildTradeSigningPayload(input);
	const signature =
		typeof input.signer?.signMessage === 'function'
			? await input.signer.signMessage(message)
			: null;

	return {
		payload,
		message,
		signature,
		nonce: payload.nonce,
	};
}

function readErrorText(error: unknown): string {
	if (error instanceof ApiError) {
		return [error.message, error.response?.message].filter(Boolean).join(' ');
	}
	if (error instanceof Error) {
		return error.message;
	}
	if (typeof error === 'object' && error !== null) {
		const record = error as Record<string, unknown>;
		const data =
			typeof record.response === 'object' && record.response !== null
				? ((record.response as Record<string, unknown>).data as
						Record<string, unknown> | undefined)
				: undefined;
		return [
			typeof record.message === 'string' ? record.message : '',
			typeof data?.message === 'string' ? data.message : '',
		]
			.filter(Boolean)
			.join(' ');
	}
	return typeof error === 'string' ? error : '';
}

function readErrorCode(error: unknown): string {
	if (error instanceof ApiError) {
		return String(error.response?.code ?? '')
			.trim()
			.toUpperCase();
	}
	if (typeof error === 'object' && error !== null) {
		const record = error as Record<string, unknown>;
		if (typeof record.code === 'string') {
			return record.code.trim().toUpperCase();
		}
		const response =
			typeof record.response === 'object' && record.response !== null
				? (record.response as Record<string, unknown>)
				: undefined;
		const data =
			typeof response?.data === 'object' && response.data !== null
				? (response.data as Record<string, unknown>)
				: undefined;
		if (typeof data?.code === 'string') {
			return data.code.trim().toUpperCase();
		}
	}
	return '';
}

/**
 * Returns true when an API or contract error indicates the trade nonce was
 * stale, expired, invalid, or already used.
 */
export function isStaleNonceError(error: unknown): boolean {
	const code = readErrorCode(error);
	if (STALE_NONCE_CODES.has(code)) {
		return true;
	}

	const text = readErrorText(error);
	if (!text) return false;

	return (
		/NonceAlreadyUsed/i.test(text) ||
		/nonce[^a-z]*(?:stale|expired|invalid|already\s*used|reused|used|mismatch)/i.test(
			text
		) ||
		/(?:stale|expired|invalid)\s*nonce/i.test(text)
	);
}
