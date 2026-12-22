import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet, mockPost } = vi.hoisted(() => ({
	mockGet: vi.fn(),
	mockPost: vi.fn(),
}));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			post: mockPost,
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (err: unknown): boolean =>
			err !== null &&
			typeof err === 'object' &&
			(err as Record<string, unknown>).isAxiosError === true,
	},
}));

import { ApiError, BaseApiService } from '../api.service';
import { adminTreasuryMethods } from '../admin/admin.treasury.methods';

class TestAdminTreasuryService extends BaseApiService {}
Object.assign(TestAdminTreasuryService.prototype, adminTreasuryMethods);
const service = new TestAdminTreasuryService() as TestAdminTreasuryService &
	typeof adminTreasuryMethods;

const ADMIN_WALLET = 'GADMIN7XQ3VJ4W6M5N7P2Q4R6S8T2U4V6W8X2Y4Z6A8B2C4D6E8F2G';
const DESTINATION = 'CD7757P47P5PT6HX6327J47S6HYO73XN5TV6V2PI47TOLZHD4LQ6ACUD';

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { success: false, message } },
		config: {},
		message,
	};
}

const DISTRIBUTION_INPUT = {
	admin: ADMIN_WALLET,
	totalAmountStroops: '25000000',
	recipients: [{ address: DESTINATION, amountStroops: '25000000' }],
};

beforeEach(() => {
	mockGet.mockReset();
	mockPost.mockReset();
});

describe('adminTreasuryMethods reads', () => {
	it('loads the exact treasury balance', async () => {
		const balance = {
			accumulatedFeesStroops: '123456789',
			updatedAt: '2026-12-22T09:00:00.000Z',
		};
		mockGet.mockResolvedValueOnce(ok(balance));

		await expect(service.getTreasuryBalance()).resolves.toEqual(balance);
		expect(mockGet).toHaveBeenCalledWith('/admin/treasury');
	});

	it('throws when the treasury balance cannot be read', async () => {
		mockGet.mockRejectedValueOnce(axiosError(401, 'Admin auth required'));

		await expect(service.getTreasuryBalance()).rejects.toMatchObject({
			name: 'ApiError',
			status: 401,
			message: 'Admin auth required',
		});
	});

	it('loads distributions and fee events with realistic records', async () => {
		const distributions = [
			{
				id: 'dist-1',
				epoch: 4,
				totalDistributedStroops: '25000000',
				recipients: [{ address: DESTINATION, amountStroops: '25000000' }],
				distributedAt: '2026-12-20T10:00:00.000Z',
				transactionHash: 'tx-dist-1',
			},
		];
		const feeEvents = [
			{
				id: 'fee-1',
				creatorAddress: DESTINATION,
				traderAddress: ADMIN_WALLET,
				amountStroops: '250000',
				collectedAt: '2026-12-20T09:00:00.000Z',
				transactionHash: 'tx-fee-1',
			},
		];
		mockGet
			.mockResolvedValueOnce(ok(distributions))
			.mockResolvedValueOnce(ok(feeEvents));

		await expect(service.getTreasuryDistributions()).resolves.toEqual(distributions);
		await expect(service.getTreasuryFeeEvents()).resolves.toEqual(feeEvents);
		expect(mockGet.mock.calls.map(([url]) => url)).toEqual([
			'/admin/treasury/distributions',
			'/admin/treasury/fees',
		]);
	});

	it('returns empty lists when distributions or fees are absent', async () => {
		mockGet
			.mockResolvedValueOnce(ok(null))
			.mockResolvedValueOnce(ok(null));

		await expect(service.getTreasuryDistributions()).resolves.toEqual([]);
		await expect(service.getTreasuryFeeEvents()).resolves.toEqual([]);
	});

	it('throws when fee events fail to load', async () => {
		mockGet.mockRejectedValueOnce(axiosError(502, 'Upstream indexer down'));

		await expect(service.getTreasuryFeeEvents()).rejects.toMatchObject({
			status: 502,
		});
	});

	it('loads the per-source fee breakdown', async () => {
		const breakdown = [
			{ source: 'trading', amountStroops: '750000', percentage: 75 },
			{ source: 'royalties', amountStroops: '250000', percentage: 25 },
		];
		mockGet.mockResolvedValueOnce(ok(breakdown));

		await expect(service.getTreasuryFeeBreakdown()).resolves.toEqual(breakdown);
		expect(mockGet).toHaveBeenCalledWith('/admin/treasury/fee-breakdown');
	});

	it('returns an empty fee breakdown for a null payload', async () => {
		mockGet.mockResolvedValueOnce(ok(null));
		await expect(service.getTreasuryFeeBreakdown()).resolves.toEqual([]);
	});

	it('throws when the fee breakdown fails to load', async () => {
		mockGet.mockRejectedValueOnce(axiosError(500, 'Breakdown failed'));

		await expect(service.getTreasuryFeeBreakdown()).rejects.toMatchObject({
			status: 500,
		});
	});
});

describe('adminTreasuryMethods allocations', () => {
	const ALLOCATION = {
		id: 'alloc-1',
		destinationAddress: DESTINATION,
		amountStroops: '10000000',
		purpose: 'grants',
		allocatedAt: '2026-12-20T10:00:00.000Z',
		transactionHash: 'tx-alloc-1',
		admin: ADMIN_WALLET,
	};

	it('loads the first page without a cursor param', async () => {
		mockGet.mockResolvedValueOnce(
			ok({ items: [ALLOCATION], nextCursor: 'cursor-2' })
		);

		const page = await service.getTreasuryAllocations();

		expect(page).toEqual({ items: [ALLOCATION], nextCursor: 'cursor-2' });
		expect(mockGet).toHaveBeenCalledWith('/admin/treasury/allocations', {
			params: {},
		});
	});

	it('passes the pagination cursor on follow-up pages', async () => {
		mockGet.mockResolvedValueOnce(ok({ items: [], nextCursor: null }));

		await expect(service.getTreasuryAllocations('cursor-2')).resolves.toEqual({
			items: [],
			nextCursor: null,
		});
		expect(mockGet).toHaveBeenCalledWith('/admin/treasury/allocations', {
			params: { cursor: 'cursor-2' },
		});
	});

	it('returns an empty page when no allocation data exists', async () => {
		mockGet.mockResolvedValueOnce(ok(null));

		await expect(service.getTreasuryAllocations()).resolves.toEqual({
			items: [],
			nextCursor: null,
		});
	});

	it('throws when allocation history fails to load', async () => {
		mockGet.mockRejectedValueOnce(axiosError(503, 'History unavailable'));

		await expect(service.getTreasuryAllocations()).rejects.toMatchObject({
			status: 503,
		});
	});

	it('allocates funds and returns the transaction hash', async () => {
		const input = {
			admin: ADMIN_WALLET,
			destinationAddress: DESTINATION,
			amountStroops: '10000000',
			purpose: 'grants',
		};
		mockPost.mockResolvedValueOnce(ok({ transactionHash: 'tx-alloc-1' }));

		await expect(service.allocateFunds(input)).resolves.toEqual({
			transactionHash: 'tx-alloc-1',
		});
		expect(mockPost).toHaveBeenCalledWith('/admin/treasury/allocate', input);
	});

	it('throws when allocating funds is rejected', async () => {
		mockPost.mockRejectedValueOnce(axiosError(403, 'Insufficient fee pool'));

		await expect(
			service.allocateFunds({
				admin: ADMIN_WALLET,
				destinationAddress: DESTINATION,
				amountStroops: '999999999',
				purpose: 'grants',
			})
		).rejects.toMatchObject({ status: 403 });
	});
});

describe('adminTreasuryMethods distributions', () => {
	it('submits a distribution and returns the confirmed epoch and hash', async () => {
		const result = { epoch: 5, transactionHash: 'confirmed-hash' };
		mockPost.mockResolvedValueOnce(ok(result));

		await expect(service.distributeTreasuryFees(DISTRIBUTION_INPUT)).resolves.toEqual(
			result
		);
		expect(mockPost).toHaveBeenCalledWith(
			'/admin/treasury/distributions',
			DISTRIBUTION_INPUT
		);
	});

	it('rejects distribution responses without a confirmed hash or epoch', async () => {
		const invalidResults: unknown[] = [
			null,
			{ epoch: 5 },
			{ epoch: 5, transactionHash: '   ' },
			{ epoch: -1, transactionHash: 'hash' },
			{ epoch: 1.5, transactionHash: 'hash' },
		];

		for (const result of invalidResults) {
			mockPost.mockResolvedValueOnce(ok(result));
			await expect(
				service.distributeTreasuryFees(DISTRIBUTION_INPUT)
			).rejects.toMatchObject({
				name: 'ApiError',
				status: 502,
				message: 'Treasury distribution was not confirmed by the server.',
			});
		}
	});

	it('throws the upstream ApiError when the distribution request fails', async () => {
		mockPost.mockRejectedValueOnce(axiosError(400, 'Invalid recipient total'));

		const error = await service
			.distributeTreasuryFees(DISTRIBUTION_INPUT)
			.catch((err: unknown) => err);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ status: 400, message: 'Invalid recipient total' });
	});
});
