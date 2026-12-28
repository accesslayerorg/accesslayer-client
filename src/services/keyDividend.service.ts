import { BaseApiService, type APIResponse } from './api.service';
import { submitCreatorContractCall } from '@/hooks/useCreatorContractActions';
import { requireTransactionHash } from '@/utils/onChainMutation.utils';
import type {
	DeclareDividendRecord,
	DeclareDividendRequest,
	DeclareDividendResult,
	DividendTokenCode,
} from '@/types/keyDividend';
import { DIVIDEND_TOKENS } from '@/utils/dividendDeclaration.utils';

type UnknownRecord = Record<string, unknown>;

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

function normalizeToken(value: unknown): DividendTokenCode {
	const candidate =
		typeof value === 'string' ? value.trim().toUpperCase() : '';
	return (DIVIDEND_TOKENS as readonly string[]).includes(candidate)
		? (candidate as DividendTokenCode)
		: 'XLM';
}

class KeyDividendService extends BaseApiService {
	/**
	 * Declares a dividend pool for a creator key (#1657):
	 * POST /keys/:id/dividends with `{ total_amount, token, wallet }`, then
	 * submits the matching `declare_dividend` contract call.
	 *
	 * The server response is the source of truth for `dividend_id`; a
	 * response without a usable id rejects rather than reporting a fake
	 * success. The contract call runs only after the API accepts the pool.
	 */
	async declareDividend(
		keyId: string,
		input: DeclareDividendRequest
	): Promise<DeclareDividendResult> {
		const { total_amount, token, wallet } = input;
		if (!keyId.trim()) throw new Error('A key id is required.');
		if (!Number.isFinite(total_amount) || total_amount <= 0) {
			throw new Error('A positive dividend amount is required.');
		}

		let response: APIResponse<unknown>;
		try {
			response = (
				await this.api.post<APIResponse<unknown>>(
					`/keys/${encodeURIComponent(keyId)}/dividends`,
					{ total_amount, token, wallet }
				)
			).data;
		} catch (error) {
			throw this.handleError(error);
		}

		const payload = asRecord(response.data);
		const dividendId = firstString(
			payload.dividend_id,
			payload.dividendId,
			payload.id
		);
		if (!dividendId) {
			throw new Error('The server did not return a dividend_id.');
		}

		const transaction = requireTransactionHash(
			await submitCreatorContractCall('declare_dividend', {
				keyId,
				total_amount,
				amountStroops: Math.round(total_amount * 1e7),
				token,
				dividendId,
				wallet,
			})
		);

		const createdAtRaw = payload.created_at ?? payload.createdAt;
		const createdAt =
			typeof createdAtRaw === 'number' && Number.isFinite(createdAtRaw)
				? createdAtRaw
				: typeof createdAtRaw === 'string' &&
					  Number.isFinite(Date.parse(createdAtRaw))
					? Date.parse(createdAtRaw)
					: Date.now();

		const record: DeclareDividendRecord = {
			dividendId,
			keyId,
			totalAmount: total_amount,
			token: normalizeToken(payload.token ?? token),
			holderCount: Math.max(
				0,
				Number(payload.holder_count ?? payload.holderCount ?? 0) || 0
			),
			createdAt,
			transactionHash: transaction.hash,
		};

		return {
			success: true,
			dividendId,
			transactionHash: transaction.hash,
			hash: transaction.hash,
			explorerUrl: transaction.explorerUrl,
			record,
		};
	}
}

export const keyDividendService = new KeyDividendService();
