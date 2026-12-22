import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { apiClient, ApiError } from '@/services/api.service';
import { keyDividendService } from '@/services/keyDividend.service';

const mocks = vi.hoisted(() => ({
	submitCreatorContractCall: vi.fn(),
}));

vi.mock('@/hooks/useCreatorContractActions', () => ({
	submitCreatorContractCall: mocks.submitCreatorContractCall,
}));

const KEY_ID = 'key-1';
const WALLET = 'GCREATORWALLETADDRESS000000000000000000000000000000000000';

function fakeApiResponse<T>(data: T) {
	return {
		data: { success: true, data, message: 'ok' },
	};
}

function apiError(status: number, message: string) {
	return new AxiosError(message, 'ERR_BAD_REQUEST', undefined, undefined, {
		status,
		statusText: 'Error',
		headers: {},
		config: { headers: new AxiosHeaders() },
		data: { success: false, message },
	});
}

describe('keyDividendService (#1657)', () => {
	let postSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		postSpy = vi.spyOn(apiClient, 'post');
		mocks.submitCreatorContractCall.mockReset();
		mocks.submitCreatorContractCall.mockResolvedValue({
			success: true,
			hash: 'tx-declare-1',
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('posts to POST /keys/:id/dividends with total_amount and triggers declare_dividend', async () => {
		postSpy.mockResolvedValueOnce(
			fakeApiResponse({ dividend_id: 'div-123', holder_count: 12 })
		);

		const result = await keyDividendService.declareDividend(KEY_ID, {
			total_amount: 250,
			token: 'XLM',
			wallet: WALLET,
		});

		expect(postSpy).toHaveBeenCalledWith('/keys/key-1/dividends', {
			total_amount: 250,
			token: 'XLM',
			wallet: WALLET,
		});
		expect(mocks.submitCreatorContractCall).toHaveBeenCalledWith(
			'declare_dividend',
			{
				keyId: KEY_ID,
				total_amount: 250,
				amountStroops: 2500000000,
				token: 'XLM',
				dividendId: 'div-123',
				wallet: WALLET,
			}
		);
		expect(result.success).toBe(true);
		expect(result.dividendId).toBe('div-123');
		expect(result.hash).toBe('tx-declare-1');
		expect(result.record).toMatchObject({
			dividendId: 'div-123',
			keyId: KEY_ID,
			totalAmount: 250,
			token: 'XLM',
			holderCount: 12,
			transactionHash: 'tx-declare-1',
		});
	});

	it('accepts camelCase dividendId from the server and URL-encodes the key id', async () => {
		postSpy.mockResolvedValueOnce(
			fakeApiResponse({ dividendId: 'div-camel' })
		);

		const result = await keyDividendService.declareDividend('key/special', {
			total_amount: 10,
			token: 'USDC',
		});

		expect(postSpy).toHaveBeenCalledWith(
			'/keys/key%2Fspecial/dividends',
			expect.objectContaining({ total_amount: 10, token: 'USDC' })
		);
		expect(result.dividendId).toBe('div-camel');
	});

	it('rejects when the server response has no dividend_id and skips the contract call', async () => {
		postSpy.mockResolvedValueOnce(fakeApiResponse({}));

		await expect(
			keyDividendService.declareDividend(KEY_ID, {
				total_amount: 10,
				token: 'XLM',
			})
		).rejects.toThrow('The server did not return a dividend_id.');
		expect(mocks.submitCreatorContractCall).not.toHaveBeenCalled();
	});

	it('throws ApiError when the API rejects the declaration', async () => {
		postSpy.mockRejectedValueOnce(apiError(400, 'Insufficient balance'));

		const error = await keyDividendService
			.declareDividend(KEY_ID, { total_amount: 10, token: 'XLM' })
			.catch((caught: unknown) => caught);

		expect(error).toBeInstanceOf(ApiError);
		expect((error as ApiError).status).toBe(400);
		expect((error as ApiError).message).toBe('Insufficient balance');
		expect(mocks.submitCreatorContractCall).not.toHaveBeenCalled();
	});

	it('rejects a contract call without a transaction hash', async () => {
		postSpy.mockResolvedValueOnce(fakeApiResponse({ dividend_id: 'div-1' }));
		mocks.submitCreatorContractCall.mockResolvedValueOnce({ success: true });

		await expect(
			keyDividendService.declareDividend(KEY_ID, {
				total_amount: 10,
				token: 'XLM',
			})
		).rejects.toThrow(
			'On-chain mutation resolved without a transaction hash'
		);
	});

	it('rejects invalid amounts before calling the API', async () => {
		await expect(
			keyDividendService.declareDividend(KEY_ID, {
				total_amount: 0,
				token: 'XLM',
			})
		).rejects.toThrow('A positive dividend amount is required.');
		expect(postSpy).not.toHaveBeenCalled();
	});
});
