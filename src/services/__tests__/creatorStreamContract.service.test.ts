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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creatorStreamContractService } from '../creatorStreamContract.service';
import { buildEarningsStream } from '@/test/builders';

const NOW = new Date('2026-06-01T00:00:00.000Z').getTime();
const ONE_DAY = 24 * 60 * 60 * 1000;

describe('CreatorStreamContractService', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		creatorStreamContractService.reset();
	});

	afterEach(() => {
		vi.useRealTimers();
		creatorStreamContractService.reset();
	});

	describe('getStreams', () => {
		it('returns the seeded streams as copies', async () => {
			const first = await creatorStreamContractService.getStreams();
			expect(first.map(stream => stream.id)).toEqual([
				'stream-1',
				'stream-2',
			]);

			first[0].withdrawnAmount = 999_999;
			const second = await creatorStreamContractService.getStreams();
			expect(second[0].withdrawnAmount).not.toBe(999_999);
		});

		it('ignores the optional creator filter and returns copies', async () => {
			const streams =
				await creatorStreamContractService.getStreams('GUNKNOWNCREATOR');

			expect(streams).toHaveLength(2);
			expect(streams[0]).not.toBe(streams[1]);
		});
	});

	describe('getStream', () => {
		it('returns a copy of a stream by id', async () => {
			const stream =
				await creatorStreamContractService.getStream('stream-1');

			expect(stream).not.toBeNull();
			expect(stream?.id).toBe('stream-1');
			expect(stream?.keySymbol).toBe('ALICE');
		});

		it('returns null for an unknown stream id', async () => {
			await expect(
				creatorStreamContractService.getStream('stream-missing')
			).resolves.toBeNull();
		});

		it('returns a copy that does not mutate stored state', async () => {
			const stream =
				await creatorStreamContractService.getStream('stream-1');
			if (stream) stream.withdrawnAmount = 123_456;

			const reloaded =
				await creatorStreamContractService.getStream('stream-1');
			expect(reloaded?.withdrawnAmount).not.toBe(123_456);
		});
	});

	describe('withdraw', () => {
		it('withdraws from a stream and updates its accounting', async () => {
			creatorStreamContractService.setMockStreams([
				buildEarningsStream({
					id: 'stream-1',
					fundedAmount: 1000,
					withdrawnAmount: 0,
					ratePerSecond: 0.001,
					startTime: NOW - 10 * ONE_DAY,
					stopTime: NOW + 10 * ONE_DAY,
					lastWithdrawalTime: NOW - ONE_DAY,
				}),
			]);

			const withdrawal = await creatorStreamContractService.withdraw(
				'stream-1',
				100
			);

			expect(withdrawal).toMatchObject({
				amountXlm: 100,
				feeXlm: 0.5,
				netAmountXlm: 99.5,
				timestamp: new Date(NOW).toISOString(),
			});
			expect(withdrawal.id).toMatch(/^w-/);
			expect(withdrawal.txHash.startsWith('e7f8a9b0c1d2')).toBe(true);
			expect(withdrawal.explorerUrl).toContain(withdrawal.txHash);

			const stream =
				await creatorStreamContractService.getStream('stream-1');
			expect(stream?.withdrawnAmount).toBe(100);
			expect(stream?.lastWithdrawalTime).toBe(NOW);
			expect(stream?.withdrawals).toHaveLength(1);
			expect(stream?.withdrawals[0]).toEqual(withdrawal);
		});

		it('applies the minimum fee to small withdrawals', async () => {
			creatorStreamContractService.setMockStreams([
				buildEarningsStream({
					id: 'stream-1',
					startTime: NOW - 10 * ONE_DAY,
					ratePerSecond: 0.001,
				}),
			]);

			const withdrawal = await creatorStreamContractService.withdraw(
				'stream-1',
				1
			);

			expect(withdrawal.feeXlm).toBe(0.01);
			expect(withdrawal.netAmountXlm).toBe(0.99);
		});

		it('rejects an unknown stream', async () => {
			await expect(
				creatorStreamContractService.withdraw('stream-missing', 1)
			).rejects.toThrow('Stream stream-missing not found');
		});

		it('rejects an amount that exceeds the claimable balance', async () => {
			creatorStreamContractService.setMockStreams([
				buildEarningsStream({
					id: 'stream-1',
					fundedAmount: 1000,
					withdrawnAmount: 0,
					ratePerSecond: 0.001,
					startTime: NOW - 10 * ONE_DAY,
					stopTime: NOW + 10 * ONE_DAY,
				}),
			]);

			await expect(
				creatorStreamContractService.withdraw('stream-1', 900)
			).rejects.toThrow(
				'Withdrawal amount of 900 XLM exceeds claimable balance of 864.0000 XLM'
			);
		});

		it('stops accrual while a stream is paused', async () => {
			creatorStreamContractService.setMockStreams([
				buildEarningsStream({
					id: 'stream-1',
					fundedAmount: 1000,
					withdrawnAmount: 0,
					ratePerSecond: 0.001,
					startTime: NOW - 10 * ONE_DAY,
					stopTime: NOW + 10 * ONE_DAY,
					isPaused: true,
					pausedAt: NOW - 9 * ONE_DAY,
				}),
			]);

			await expect(
				creatorStreamContractService.withdraw('stream-1', 100)
			).rejects.toThrow('exceeds claimable balance of 86.4000 XLM');
		});

		it('rejects a zero or negative amount', async () => {
			creatorStreamContractService.setMockStreams([
				buildEarningsStream({ id: 'stream-1' }),
			]);

			await expect(
				creatorStreamContractService.withdraw('stream-1', 0)
			).rejects.toThrow('Withdrawal amount must be greater than zero');
			await expect(
				creatorStreamContractService.withdraw('stream-1', -5)
			).rejects.toThrow('Withdrawal amount must be greater than zero');
		});
	});

	describe('setMockStreams and reset', () => {
		it('replaces streams with copies of the supplied values', async () => {
			const stream = buildEarningsStream({
				id: 'custom',
				keySymbol: 'CUST',
			});
			creatorStreamContractService.setMockStreams([stream]);
			stream.keySymbol = 'MUTATED';

			const streams = await creatorStreamContractService.getStreams();
			expect(streams).toHaveLength(1);
			expect(streams[0].keySymbol).toBe('CUST');
		});

		it('restores the default seeded streams', async () => {
			creatorStreamContractService.setMockStreams([]);
			expect(await creatorStreamContractService.getStreams()).toEqual([]);

			creatorStreamContractService.reset();

			expect(await creatorStreamContractService.getStreams()).toHaveLength(
				2
			);
		});
	});
});
