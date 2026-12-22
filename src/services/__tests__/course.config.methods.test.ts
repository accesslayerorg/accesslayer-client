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
import { courseConfigMethods } from '../course/course.config.methods';
import type { Course } from '../course/course.catalog.types';

class TestCourseConfigService extends BaseApiService {
	PROFILE_CACHE_TTL = 30000;
}
Object.assign(TestCourseConfigService.prototype, courseConfigMethods);
const service = new TestCourseConfigService() as TestCourseConfigService &
	typeof courseConfigMethods;

const WALLET = 'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H';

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

beforeEach(() => {
	mockGet.mockReset();
	mockPost.mockReset();
});

describe('courseConfigMethods co-creator and curve config', () => {
	it('sets a co-creator address and split', async () => {
		const updated = { id: 'key-1', coCreatorAddress: WALLET, coCreatorSplitBps: 1500 } as Course;
		mockPost.mockResolvedValueOnce(ok(updated));

		await expect(
			service.setCoCreator('key-1', WALLET, 1500)
		).resolves.toEqual(updated);
		expect(mockPost).toHaveBeenCalledWith('/courses/key-1/co-creator', {
			address: WALLET,
			splitBps: 1500,
		});
	});

	it('throws when setting a co-creator is rejected', async () => {
		mockPost.mockRejectedValueOnce(axiosError(400, 'Split exceeds 5000 bps'));

		await expect(
			service.setCoCreator('key-1', WALLET, 9000)
		).rejects.toMatchObject({ status: 400, message: 'Split exceeds 5000 bps' });
	});

	it('loads graduated curve config, buyback info and key config', async () => {
		const curve = {
			keyId: 'key-1',
			hasGraduatedCurve: true,
			defaultExponent: 2,
			milestones: [
				{ supplyThreshold: 100, exponent: 2, simulatedPrice: 12_500_000 },
			],
		};
		const buyback = {
			keyId: 'key-1',
			deprecated: true,
			buybackPriceStroops: 9_500_000,
			expiryDate: '2027-01-31T00:00:00.000Z',
			terms: 'Creator buyback',
			isActive: true,
		};
		const config = {
			keyId: 'key-1',
			buyPriceStroops: 25_000_000,
			sellPriceStroops: 24_000_000,
			spreadStroops: 1_000_000,
			spreadBps: 400,
			holdingCap: 50,
		};
		mockGet
			.mockResolvedValueOnce(ok(curve))
			.mockResolvedValueOnce(ok(buyback))
			.mockResolvedValueOnce(ok(config));

		await expect(service.getCurveConfig('key-1')).resolves.toEqual(curve);
		await expect(service.getKeyBuyback('key-1')).resolves.toEqual(buyback);
		await expect(service.getKeyConfig('key-1')).resolves.toEqual(config);
		expect(mockGet.mock.calls.map(([url]) => url)).toEqual([
			'/keys/key-1/curve-config',
			'/keys/key-1/buyback',
			'/keys/key-1/config',
		]);
	});

	it('throws when key config cannot be read', async () => {
		mockGet.mockRejectedValueOnce(axiosError(404, 'Key not found'));

		await expect(service.getKeyConfig('missing')).rejects.toMatchObject({
			status: 404,
		});
	});
});

describe('courseConfigMethods dynamic fee rate', () => {
	it('passes the abort signal and returns the contract fee rate', async () => {
		const rate = {
			baseFeeBps: 500,
			volumeTierDiscountBps: 50,
			protocolFeeBps: 250,
			creatorRoyaltyBps: 250,
		};
		const controller = new AbortController();
		mockGet.mockResolvedValueOnce(ok(rate));

		await expect(
			service.getDynamicFeeRate('key-1', { signal: controller.signal })
		).resolves.toEqual(rate);
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/fee-rate', {
			signal: controller.signal,
		});
	});

	it('logs a request without a config still passes an undefined signal', async () => {
		mockGet.mockResolvedValueOnce(ok({ baseFeeBps: 500 }));

		await service.getDynamicFeeRate('key-1');
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/fee-rate', {
			signal: undefined,
		});
	});

	it('rethrows canceled requests unchanged', async () => {
		const canceled = Object.assign(new Error('canceled'), {
			name: 'CanceledError',
		});
		mockGet.mockRejectedValueOnce(canceled);
		await expect(service.getDynamicFeeRate('key-1')).rejects.toBe(canceled);

		const aborted = Object.assign(new Error('aborted'), { name: 'AbortError' });
		mockGet.mockRejectedValueOnce(aborted);
		await expect(service.getDynamicFeeRate('key-1')).rejects.toBe(aborted);

		const errCanceled = { code: 'ERR_CANCELED', message: 'canceled' };
		mockGet.mockRejectedValueOnce(errCanceled);
		await expect(service.getDynamicFeeRate('key-1')).rejects.toBe(errCanceled);
	});

	it('wraps other fee-rate failures in ApiError', async () => {
		mockGet.mockRejectedValueOnce(axiosError(503, 'RPC unavailable'));

		await expect(service.getDynamicFeeRate('key-1')).rejects.toMatchObject({
			name: 'ApiError',
			status: 503,
			message: 'RPC unavailable',
		});
	});
});

describe('courseConfigMethods vesting, oracle and cooldown reads', () => {
	it('loads the vesting schedule with and without a wallet filter', async () => {
		const schedule = {
			keyId: 'key-1',
			beneficiary: WALLET,
			totalAllocationXlm: 1000,
			vestedAmountXlm: 250,
			claimedAmountXlm: 100,
			claimableXlm: 150,
			startAt: '2026-01-01T00:00:00.000Z',
			cliffAt: '2026-04-01T00:00:00.000Z',
			endAt: '2027-01-01T00:00:00.000Z',
		};
		mockGet
			.mockResolvedValueOnce(ok(schedule))
			.mockResolvedValueOnce(ok(schedule));

		await expect(service.getKeyVesting('key-1', WALLET)).resolves.toEqual(schedule);
		expect(mockGet).toHaveBeenLastCalledWith('/keys/key-1/vesting', {
			params: { wallet: WALLET },
		});

		await service.getKeyVesting('key-1');
		expect(mockGet).toHaveBeenLastCalledWith('/keys/key-1/vesting', {
			params: undefined,
		});
	});

	it('loads vesting claims and normalizes non-array data to empty', async () => {
		const claims = [
			{
				id: 'claim-1',
				amountXlm: 150,
				claimedAt: '2026-11-15T10:00:00.000Z',
				transactionHash: 'tx-claim-1',
			},
		];
		mockGet.mockResolvedValueOnce(ok(claims));

		await expect(
			service.getKeyVestingClaims('key-1', WALLET)
		).resolves.toEqual(claims);
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/vesting/claims', {
			params: { wallet: WALLET },
		});

		mockGet.mockResolvedValueOnce(ok(null));
		await expect(service.getKeyVestingClaims('key-1', WALLET)).resolves.toEqual(
			[]
		);
	});

	it('loads the oracle price with source and staleness metadata', async () => {
		const oracle = {
			keyId: 'key-1',
			priceStroops: 24_750_000,
			updatedAt: '2026-12-22T09:55:00.000Z',
			source: 'reflector',
			maxAgeSeconds: 300,
		};
		mockGet.mockResolvedValueOnce(ok(oracle));

		await expect(service.getKeyOraclePrice('key-1')).resolves.toEqual(oracle);
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/oracle');
	});

	it('throws when the oracle price fails to load', async () => {
		mockGet.mockRejectedValueOnce(axiosError(500, 'Oracle down'));

		await expect(service.getKeyOraclePrice('key-1')).rejects.toMatchObject({
			status: 500,
		});
	});

	it('loads trade cooldown info', async () => {
		const cooldown = {
			keyId: 'key-1',
			nextBuyAllowedAt: '2026-12-22T12:00:00.000Z',
			cooldownDurationSeconds: 3600,
		};
		mockGet.mockResolvedValueOnce(ok(cooldown));

		await expect(service.getTradeCooldownStatus('key-1')).resolves.toEqual(
			cooldown
		);
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/trade-cooldown');
	});
});

describe('courseConfigMethods lockup, price floor, flags and bond', () => {
	it('loads wallet lock-up status using the wallet path', async () => {
		const lockup = {
			keyId: 'key-1',
			wallet: WALLET,
			unlockAt: '2027-01-01T00:00:00.000Z',
			isLocked: true,
			lockupDurationSeconds: 86_400,
		};
		mockGet.mockResolvedValueOnce(ok(lockup));

		await expect(service.getKeyLockup('key-1', WALLET)).resolves.toEqual(lockup);
		expect(mockGet).toHaveBeenCalledWith(`/keys/key-1/lockup/${WALLET}`);
	});

	it('loads price floor and performance bond data', async () => {
		const floor = {
			keyId: 'key-1',
			floorPriceStroops: 20_000_000,
			isActive: true,
			updatedAt: '2026-12-20T00:00:00.000Z',
		};
		const bond = {
			keyId: 'key-1',
			amountXlm: 500,
			state: 'active',
			releaseDate: '2027-03-01T00:00:00.000Z',
			milestone: '10k volume',
		};
		mockGet
			.mockResolvedValueOnce(ok(floor))
			.mockResolvedValueOnce(ok(bond));

		await expect(service.getKeyPriceFloor('key-1')).resolves.toEqual(floor);
		await expect(service.getPerformanceBond('key-1')).resolves.toEqual(bond);
		expect(mockGet.mock.calls.map(([url]) => url)).toEqual([
			'/keys/key-1/price-floor',
			'/keys/key-1/performance-bond',
		]);
	});

	it('loads community flags with an optional wallet filter', async () => {
		const flags = {
			keyId: 'key-1',
			flagCount: 2,
			threshold: 3,
			autoFrozen: false,
			requiredStakeStroops: 5_000_000,
			userFlag: null,
		};
		mockGet
			.mockResolvedValueOnce(ok(flags))
			.mockResolvedValueOnce(ok(flags));

		await expect(service.getKeyFlags('key-1', WALLET)).resolves.toEqual(flags);
		expect(mockGet).toHaveBeenLastCalledWith('/keys/key-1/flags', {
			params: { wallet: WALLET },
		});

		await service.getKeyFlags('key-1');
		expect(mockGet).toHaveBeenLastCalledWith('/keys/key-1/flags', {
			params: undefined,
		});
	});

	it('submits a flag and fills missing echo fields from the request', async () => {
		mockPost.mockResolvedValueOnce(
			ok({ txHash: 'tx-flag-1', createdAt: '2026-12-22T10:00:00.000Z' })
		);

		const receipt = await service.flagKey('key-1', {
			reasonCode: 'spam',
			stakeStroops: 5_000_000,
			walletAddress: WALLET,
		});

		expect(mockPost).toHaveBeenCalledWith('/keys/key-1/flags', {
			reasonCode: 'spam',
			stakeStroops: 5_000_000,
			walletAddress: WALLET,
		});
		expect(receipt).toEqual({
			txHash: 'tx-flag-1',
			keyId: 'key-1',
			walletAddress: WALLET,
			reasonCode: 'spam',
			stakeStroops: 5_000_000,
			createdAt: '2026-12-22T10:00:00.000Z',
		});
	});

	it('throws when a flag submission is rejected', async () => {
		mockPost.mockRejectedValueOnce(axiosError(400, 'Stake below minimum'));

		await expect(
			service.flagKey('key-1', {
				reasonCode: 'fraud',
				stakeStroops: 1,
				walletAddress: WALLET,
			})
		).rejects.toMatchObject({ status: 400 });
	});
});

describe('courseConfigMethods circuit breaker', () => {
	it('loads circuit breaker status and defaults to active on empty data', async () => {
		const triggered = {
			status: 'triggered' as const,
			triggeredAt: '2026-12-22T09:00:00.000Z',
			velocityPct: 32,
			thresholdPct: 25,
			resetMessage: 'Reset KEY-1 circuit breaker',
			adminWallets: [WALLET],
		};
		mockGet
			.mockResolvedValueOnce(ok(triggered))
			.mockResolvedValueOnce(ok(null));

		await expect(service.getKeyCircuitBreakerStatus('key-1')).resolves.toEqual(
			triggered
		);
		await expect(service.getKeyCircuitBreakerStatus('key-1')).resolves.toEqual({
			status: 'active',
		});
		expect(mockGet).toHaveBeenCalledWith(
			'/keys/key-1/circuit-breaker/status'
		);
	});

	it('submits a signed circuit breaker reset', async () => {
		const input = {
			signature: 'sig-reset',
			signer: WALLET,
			message: 'Reset KEY-1 circuit breaker',
		};
		mockPost.mockResolvedValueOnce({ data: {} });

		await service.resetKeyCircuitBreaker('key-1', input);

		expect(mockPost).toHaveBeenCalledWith(
			'/keys/key-1/circuit-breaker/reset',
			input
		);
	});

	it('throws when the circuit breaker reset fails', async () => {
		mockPost.mockRejectedValueOnce(axiosError(403, 'Not a key admin'));

		await expect(
			service.resetKeyCircuitBreaker('key-1', {
				signature: 'sig',
				signer: WALLET,
				message: 'Reset',
			})
		).rejects.toMatchObject({ status: 403 });
	});
});

describe('courseConfigMethods 404 fallbacks (known defect)', () => {
	it('currently rejects axios 404s instead of returning null', async () => {
		// The catch blocks check `error instanceof ApiError`, but axios rejects
		// with an AxiosError. The intended 404 -> null fallback therefore never
		// runs for the trade cooldown, lock-up, price floor, flag and bond
		// reads. Recorded as a separate defect.
		mockGet.mockRejectedValue(axiosError(404, 'Not found'));

		await expect(service.getTradeCooldownStatus('key-1')).rejects.toMatchObject({
			status: 404,
		});
		await expect(service.getKeyLockup('key-1', WALLET)).rejects.toMatchObject({
			status: 404,
		});
		await expect(service.getKeyPriceFloor('key-1')).rejects.toMatchObject({
			status: 404,
		});
		await expect(service.getKeyFlags('key-1')).rejects.toMatchObject({
			status: 404,
		});
		await expect(service.getPerformanceBond('key-1')).rejects.toMatchObject({
			status: 404,
		});
	});

	it('surfaces non-404 upstream failures as ApiError', async () => {
		mockGet.mockRejectedValueOnce(axiosError(500, 'Contract read failed'));

		const error = await service
			.getKeyLockup('key-1', WALLET)
			.catch((err: unknown) => err);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ status: 500 });
	});
});
