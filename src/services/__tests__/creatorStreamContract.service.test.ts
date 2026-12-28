import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../api.service';
import { CreatorStreamContractService } from '../creatorStreamContract.service';
import { creatorKeysContractService } from '../creatorKeysContract.service';
import { buildStellarExpertTxUrl } from '@/constants/stellar';
import {
	apiStreamFixture,
	apiWithdrawalFixture,
	contractStreamFixture,
	creatorAddress,
	withdrawalTxHash,
} from '@/test/fixtures/creatorStreams';

describe('CreatorStreamContractService', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('combines indexer history with current contract stream state', async () => {
		const apiGet = vi.spyOn(apiClient, 'get').mockResolvedValue({
			data: { data: [apiStreamFixture] },
		} as never);
		const contractRead = vi
			.spyOn(creatorKeysContractService, 'getEarningsStreams')
			.mockResolvedValue([contractStreamFixture]);
		const service = new CreatorStreamContractService();

		const streams = await service.getStreams(creatorAddress);

		expect(apiGet).toHaveBeenCalledWith('/streams', {
			params: { creator: creatorAddress },
		});
		expect(contractRead).toHaveBeenCalledWith(creatorAddress);
		expect(streams).toHaveLength(1);
		expect(streams[0]).toMatchObject({
			id: apiStreamFixture.id,
			keyName: apiStreamFixture.keyName,
			fundedAmount: 1500,
			withdrawnAmount: 250,
			ratePerSecond: 0.0002,
		});
		expect(streams[0]?.withdrawals[0]?.txHash).toBe(withdrawalTxHash);
		expect(streams[0]?.withdrawals[0]?.explorerUrl).toBe(
			buildStellarExpertTxUrl(withdrawalTxHash)
		);
	});

	it('returns an empty list for an account with no indexed or on-chain streams', async () => {
		vi.spyOn(apiClient, 'get').mockResolvedValue({
			data: { data: [] },
		} as never);
		vi.spyOn(
			creatorKeysContractService,
			'getEarningsStreams'
		).mockResolvedValue([]);
		const service = new CreatorStreamContractService();

		await expect(service.getStreams(creatorAddress)).resolves.toEqual([]);
	});

	it('surfaces indexer failures when the contract cannot be read', async () => {
		vi.spyOn(apiClient, 'get').mockRejectedValue(
			new Error('Indexer unavailable')
		);
		vi.spyOn(
			creatorKeysContractService,
			'getEarningsStreams'
		).mockRejectedValue(new Error('RPC unavailable'));
		const service = new CreatorStreamContractService();

		await expect(service.getStreams(creatorAddress)).rejects.toMatchObject({
			name: 'ApiError',
			message: 'Indexer unavailable',
		});
	});

	it('uses a successful empty contract read when the indexer is unavailable', async () => {
		vi.spyOn(apiClient, 'get').mockRejectedValue(
			new Error('Indexer unavailable')
		);
		vi.spyOn(
			creatorKeysContractService,
			'getEarningsStreams'
		).mockResolvedValue([]);
		const service = new CreatorStreamContractService();

		await expect(service.getStreams(creatorAddress)).resolves.toEqual([]);
	});

	it('falls back to the creator list when the detail endpoint is missing', async () => {
		const notFoundError = Object.assign(new Error('Not found'), {
			isAxiosError: true,
			response: { status: 404, data: { message: 'Not found' } },
		});
		const apiGet = vi
			.spyOn(apiClient, 'get')
			.mockRejectedValueOnce(notFoundError)
			.mockResolvedValueOnce({
				data: { data: [apiStreamFixture] },
			} as never);
		vi.spyOn(
			creatorKeysContractService,
			'getEarningsStreams'
		).mockResolvedValue([]);
		const service = new CreatorStreamContractService();

		await expect(
			service.getStream(apiStreamFixture.id, creatorAddress)
		).resolves.toMatchObject({ id: apiStreamFixture.id });
		expect(apiGet).toHaveBeenNthCalledWith(2, '/streams', {
			params: { creator: creatorAddress },
		});
	});

	it('returns a withdrawal only when the API provides a real transaction hash', async () => {
		const apiGet = vi.spyOn(apiClient, 'get').mockResolvedValue({
			data: { data: apiStreamFixture },
		} as never);
		const apiPost = vi.spyOn(apiClient, 'post').mockResolvedValue({
			data: { data: apiWithdrawalFixture },
		} as never);
		const service = new CreatorStreamContractService();

		const withdrawal = await service.withdraw(
			apiStreamFixture.id,
			100,
			creatorAddress
		);

		expect(apiGet).toHaveBeenCalledWith(
			`/streams/${encodeURIComponent(apiStreamFixture.id)}`,
			{ params: { creator: creatorAddress } }
		);
		expect(apiPost).toHaveBeenCalledWith(
			`/streams/${encodeURIComponent(apiStreamFixture.id)}/withdraw`,
			{ amount: 100, creatorAddress }
		);
		expect(withdrawal.txHash).toBe(withdrawalTxHash);
		expect(withdrawal.explorerUrl).toBe(
			buildStellarExpertTxUrl(withdrawalTxHash)
		);
	});

	it('does not fabricate a transaction when the API receipt has no hash', async () => {
		vi.spyOn(apiClient, 'get').mockResolvedValue({
			data: { data: apiStreamFixture },
		} as never);
		vi.spyOn(apiClient, 'post').mockResolvedValue({
			data: {
				data: {
					...apiWithdrawalFixture,
					txHash: undefined,
					transactionHash: undefined,
					hash: undefined,
				},
			},
		} as never);
		const service = new CreatorStreamContractService();

		await expect(service.withdraw(apiStreamFixture.id, 100)).rejects.toThrow(
			'no transaction hash was returned'
		);
	});

	it('rejects invalid withdrawal amounts without calling the API', async () => {
		const apiPost = vi.spyOn(apiClient, 'post');
		const service = new CreatorStreamContractService();

		await expect(
			service.withdraw(
				apiStreamFixture.id,
				Number.NaN,
				creatorAddress,
				apiStreamFixture
			)
		).rejects.toThrow('Withdrawal amount must be greater than zero');
		expect(apiPost).not.toHaveBeenCalled();
	});
});
