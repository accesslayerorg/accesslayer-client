import { BaseApiService, type APIResponse } from './api.service';
import { creatorKeysContractService } from './creatorKeysContract.service';
import type { EarningsStream, StreamWithdrawal } from '@/types/stream';
import { calculateClaimableBalance } from '@/utils/stream.utils';
import { buildStellarExpertTxUrl } from '@/constants/stellar';

interface RawStreamWithdrawal {
	id?: string;
	txHash?: string;
	tx_hash?: string;
	transactionHash?: string;
	transaction_hash?: string;
	hash?: string;
	amountXlm?: number | string;
	amount_xlm?: number | string;
	amount?: number | string;
	feeXlm?: number | string;
	fee_xlm?: number | string;
	fee?: number | string;
	netAmountXlm?: number | string;
	net_amount_xlm?: number | string;
	netAmount?: number | string;
	timestamp?: string | number;
	createdAt?: string | number;
	created_at?: string | number;
	explorerUrl?: string;
}

interface RawEarningsStream {
	id?: string;
	streamId?: string;
	stream_id?: string;
	creatorAddress?: string;
	creator_address?: string;
	creator?: string;
	keyId?: string;
	key_id?: string;
	keySymbol?: string;
	key_symbol?: string;
	symbol?: string;
	keyName?: string;
	key_name?: string;
	name?: string;
	keyAvatarUrl?: string;
	key_avatar_url?: string;
	avatarUrl?: string;
	fundedAmount?: number;
	funded_amount?: number;
	totalFunded?: number;
	withdrawnAmount?: number;
	withdrawn_amount?: number;
	totalWithdrawn?: number;
	ratePerSecond?: number;
	rate_per_second?: number;
	rate?: number;
	startTime?: number | string;
	start_time?: number | string;
	stopTime?: number | string;
	stop_time?: number | string;
	endTime?: number | string;
	lastWithdrawalTime?: number | string;
	last_withdrawal_time?: number | string;
	pausedAt?: number | string | null;
	paused_at?: number | string | null;
	isPaused?: boolean;
	is_paused?: boolean;
	paused?: boolean;
	withdrawals?: RawStreamWithdrawal[];
}

function toMs(value: number | string | null | undefined): number | undefined {
	if (value == null || value === '') return undefined;
	if (typeof value === 'number') {
		if (!Number.isFinite(value)) return undefined;
		return value < 1_000_000_000_000 ? value * 1000 : value;
	}
	const numeric = Number(value);
	if (value.trim() !== '' && Number.isFinite(numeric)) return toMs(numeric);
	const parsed = Date.parse(value);
	return Number.isFinite(parsed) ? parsed : undefined;
}

function toIso(value: number | string | null | undefined): string | undefined {
	const ms = toMs(value);
	return ms == null ? undefined : new Date(ms).toISOString();
}

function toNumber(value: unknown): number | undefined {
	if (typeof value === 'number' && Number.isFinite(value)) return value;
	if (typeof value === 'string' && value.trim() !== '') {
		const n = Number(value);
		return Number.isFinite(n) ? n : undefined;
	}
	return undefined;
}

function normalizeWithdrawal(
	raw: RawStreamWithdrawal
): StreamWithdrawal | null {
	const txHash =
		raw.txHash ??
		raw.tx_hash ??
		raw.transactionHash ??
		raw.transaction_hash ??
		raw.hash;
	if (typeof txHash !== 'string' || !/^[0-9a-f]{64}$/i.test(txHash.trim())) {
		return null;
	}
	const amountXlm =
		toNumber(raw.amountXlm) ??
		toNumber(raw.amount_xlm) ??
		toNumber(raw.amount);
	if (amountXlm === undefined || amountXlm < 0) return null;
	const feeXlm =
		toNumber(raw.feeXlm) ?? toNumber(raw.fee_xlm) ?? toNumber(raw.fee) ?? 0;
	const netAmountXlm =
		toNumber(raw.netAmountXlm) ??
		toNumber(raw.net_amount_xlm) ??
		toNumber(raw.netAmount) ??
		Math.max(0, amountXlm - feeXlm);
	const timestamp = toIso(raw.timestamp ?? raw.createdAt ?? raw.created_at);
	if (!timestamp) return null;
	return {
		id: raw.id ?? txHash.trim(),
		txHash: txHash.trim(),
		amountXlm,
		feeXlm,
		netAmountXlm,
		timestamp,
		explorerUrl: buildStellarExpertTxUrl(txHash.trim()),
	};
}

function normalizeStream(raw: RawEarningsStream): EarningsStream | null {
	const id = raw.id ?? raw.streamId ?? raw.stream_id;
	if (!id) return null;
	const startTime = toMs(raw.startTime ?? raw.start_time);
	const stopTime = toMs(raw.stopTime ?? raw.stop_time ?? raw.endTime);
	const fundedAmount =
		toNumber(raw.fundedAmount) ??
		toNumber(raw.funded_amount) ??
		toNumber(raw.totalFunded);
	const withdrawnAmount =
		toNumber(raw.withdrawnAmount) ??
		toNumber(raw.withdrawn_amount) ??
		toNumber(raw.totalWithdrawn);
	const ratePerSecond =
		toNumber(raw.ratePerSecond) ??
		toNumber(raw.rate_per_second) ??
		toNumber(raw.rate);
	if (
		startTime === undefined ||
		stopTime === undefined ||
		fundedAmount === undefined ||
		withdrawnAmount === undefined ||
		ratePerSecond === undefined ||
		fundedAmount < 0 ||
		withdrawnAmount < 0 ||
		ratePerSecond < 0
	) {
		return null;
	}
	const pausedAt = toMs(raw.pausedAt ?? raw.paused_at);
	const lastWithdrawalTime =
		toMs(raw.lastWithdrawalTime ?? raw.last_withdrawal_time) ?? startTime;
	const withdrawals = (raw.withdrawals ?? [])
		.map(normalizeWithdrawal)
		.filter((w): w is StreamWithdrawal => w !== null);

	return {
		id,
		creatorAddress:
			raw.creatorAddress ?? raw.creator_address ?? raw.creator ?? '',
		keyId: raw.keyId ?? raw.key_id ?? id,
		keySymbol: raw.keySymbol ?? raw.key_symbol ?? raw.symbol ?? '',
		keyName: raw.keyName ?? raw.key_name ?? raw.name ?? 'Creator stream',
		keyAvatarUrl: raw.keyAvatarUrl ?? raw.key_avatar_url ?? raw.avatarUrl,
		fundedAmount,
		withdrawnAmount,
		ratePerSecond,
		startTime,
		stopTime,
		lastWithdrawalTime,
		pausedAt,
		isPaused: Boolean(
			raw.isPaused ??
			raw.is_paused ??
			raw.paused ??
			(pausedAt != null && pausedAt > 0)
		),
		withdrawals,
	};
}

function extractStreams(value: unknown): RawEarningsStream[] {
	if (Array.isArray(value)) return value as RawEarningsStream[];
	if (typeof value !== 'object' || value === null) return [];
	const record = value as { streams?: unknown; result?: unknown };
	if (Array.isArray(record.streams))
		return record.streams as RawEarningsStream[];
	if (Array.isArray(record.result))
		return record.result as RawEarningsStream[];
	return [];
}

export class CreatorStreamContractService extends BaseApiService {
	async getStreams(creatorAddress?: string): Promise<EarningsStream[]> {
		const params = creatorAddress ? { creator: creatorAddress } : undefined;
		let apiStreams: RawEarningsStream[] = [];
		let apiError: unknown;
		try {
			const response = await this.api.get<APIResponse<RawEarningsStream[]>>(
				'/streams',
				{ params }
			);
			apiStreams = extractStreams(response.data?.data);
		} catch (error) {
			apiError = error;
		}

		let contractStreams: RawEarningsStream[] = [];
		let contractReadSucceeded = false;
		if (creatorAddress) {
			try {
				contractStreams = extractStreams(
					await creatorKeysContractService.getEarningsStreams(
						creatorAddress
					)
				);
				contractReadSucceeded = true;
			} catch {
				// The indexer remains usable when the RPC or contract method is unavailable.
			}
		}
		if (apiError && !contractReadSucceeded) throw this.handleError(apiError);

		const byId = new Map<string, EarningsStream>();
		// Indexer data is inserted first to retain its transaction history and
		// enriched metadata; valid on-chain state takes precedence for balances.
		for (const raw of [...apiStreams, ...contractStreams]) {
			const normalized = normalizeStream(raw);
			if (!normalized) continue;
			const existing = byId.get(normalized.id);
			byId.set(
				normalized.id,
				existing
					? {
							...existing,
							...normalized,
							creatorAddress:
								normalized.creatorAddress || existing.creatorAddress,
							keyName:
								normalized.keyName !== 'Creator stream'
									? normalized.keyName
									: existing.keyName,
							keySymbol: normalized.keySymbol || existing.keySymbol,
							keyAvatarUrl:
								existing.keyAvatarUrl ?? normalized.keyAvatarUrl,
							withdrawals: normalized.withdrawals.length
								? normalized.withdrawals
								: existing.withdrawals,
						}
					: normalized
			);
		}

		return Array.from(byId.values()).sort(
			(a, b) => b.startTime - a.startTime
		);
	}

	async getStream(
		streamId: string,
		creatorAddress?: string
	): Promise<EarningsStream | null> {
		try {
			const response = await this.api.get<APIResponse<RawEarningsStream>>(
				`/streams/${encodeURIComponent(streamId)}`,
				{ params: creatorAddress ? { creator: creatorAddress } : undefined }
			);
			const normalized = normalizeStream(
				(response.data?.data ?? {}) as RawEarningsStream
			);
			if (normalized) return normalized;
		} catch (error) {
			const apiError = this.handleError(error);
			if (apiError.status !== 404) throw apiError;
		}

		const streams = await this.getStreams(creatorAddress);
		return streams.find(s => s.id === streamId) ?? null;
	}

	async withdraw(
		streamId: string,
		amount: number,
		creatorAddress?: string,
		streamSnapshot?: EarningsStream
	): Promise<StreamWithdrawal> {
		const stream =
			streamSnapshot?.id === streamId
				? streamSnapshot
				: await this.getStream(streamId, creatorAddress);
		if (!stream) {
			throw new Error(`Stream ${streamId} not found`);
		}

		if (!Number.isFinite(amount) || amount <= 0) {
			throw new Error('Withdrawal amount must be greater than zero');
		}
		const claimable = calculateClaimableBalance(stream);
		if (amount > claimable) {
			throw new Error(
				`Withdrawal amount of ${amount} XLM exceeds claimable balance of ${claimable.toFixed(4)} XLM`
			);
		}
		let rawWithdrawal: RawStreamWithdrawal;
		try {
			const response = await this.api.post<APIResponse<RawStreamWithdrawal>>(
				`/streams/${encodeURIComponent(streamId)}/withdraw`,
				{ amount, creatorAddress }
			);
			rawWithdrawal = response.data?.data ?? {};
		} catch (error) {
			throw this.handleError(error);
		}

		const withdrawal = normalizeWithdrawal(rawWithdrawal);
		if (!withdrawal) {
			throw new Error(
				'Withdrawal completed but no transaction hash was returned'
			);
		}

		return withdrawal;
	}
}

export const creatorStreamContractService = new CreatorStreamContractService();
