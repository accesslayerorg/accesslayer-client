import { ApiError, type APIResponse } from '../api.service';
import type { ContractDynamicFeeRate } from '@/utils/dynamicFeeRate.utils';
import type { CourseServiceHost } from '../serviceHost';
import type { Course } from './course.catalog.types';
import type {
  GraduatedCurveConfig,
  TradeCooldownInfo,
  KeyWalletCooldownInfo,
  KeyLockupInfo,
  KeyPriceFloor,
  KeyConfig,
  KeyVestingSchedule,
  KeyVestingClaim,
  KeyOraclePrice,
  PerformanceBond,
  KeyFlagReasonCode,
  KeyFlagsStatus,
  KeyFlagReceipt,
  KeyCircuitBreakerStatus,
  ResetKeyCircuitBreakerInput
} from './course.config.types';
import type { KeyBuybackInfo } from './course.market.types';

export const courseConfigMethods = {
	// Circuit breaker status for a key (#1645) - GET /keys/:keyId/circuit-breaker/status
	async getKeyCircuitBreakerStatus(
		this: CourseServiceHost,
		keyId: string
	): Promise<KeyCircuitBreakerStatus> {
		try {
			const response = await this.api.get<
				APIResponse<KeyCircuitBreakerStatus>
			>(`/keys/${keyId}/circuit-breaker/status`);

			return response.data.data ?? { status: 'active' };
		} catch (error) {
			throw this.handleError(error);
		}
	},

	// Submit a wallet-signed reset for a tripped circuit breaker (#1645) - POST /keys/:keyId/circuit-breaker/reset
	async resetKeyCircuitBreaker(
		this: CourseServiceHost,
		keyId: string,
		input: ResetKeyCircuitBreakerInput
	): Promise<void> {
		try {
			await this.api.post(`/keys/${keyId}/circuit-breaker/reset`, input);
		} catch (error) {
			throw this.handleError(error);
		}
	},

	// Set co-creator address and split - POST /courses/:id/co-creator
	async setCoCreator(
		this: CourseServiceHost,
		courseId: string,
		address: string,
		splitBps: number
	): Promise<Course> {
		try {
			const response = await this.api.post<APIResponse<Course>>(
				`/courses/${courseId}/co-creator`,
				{ address, splitBps }
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},

	// Get graduated curve config - GET /keys/:keyId/curve-config
	async getCurveConfig(
		this: CourseServiceHost,
		keyId: string
	): Promise<GraduatedCurveConfig> {
		try {
			const response = await this.api.get<APIResponse<GraduatedCurveConfig>>(
				`/keys/${keyId}/curve-config`
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},

	// Get key buyback info - GET /keys/:keyId/buyback
	async getKeyBuyback(
		this: CourseServiceHost,
		keyId: string
	): Promise<KeyBuybackInfo> {
		try {
			const response = await this.api.get<APIResponse<KeyBuybackInfo>>(
				`/keys/${keyId}/buyback`
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},

	// Get live key trading config - GET /keys/:keyId/config (#951)
	async getKeyConfig(
		this: CourseServiceHost,
		keyId: string
	): Promise<KeyConfig> {
		try {
			const response = await this.api.get<APIResponse<KeyConfig>>(
				`/keys/${keyId}/config`
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},

	// Get the dynamic fee rate from the contract - GET /keys/:keyId/fee-rate (#994)
	async getDynamicFeeRate(
		this: CourseServiceHost,
		keyId: string,
		config?: { signal?: AbortSignal }
	): Promise<ContractDynamicFeeRate> {
		try {
			const response = await this.api.get<
				APIResponse<ContractDynamicFeeRate>
			>(`/keys/${keyId}/fee-rate`, { signal: config?.signal });

			return response.data.data;
		} catch (error: unknown) {
			if (
				error instanceof Error &&
				(error.name === 'CanceledError' || error.name === 'AbortError')
			) {
				throw error;
			}
			if (
				typeof error === 'object' &&
				error !== null &&
				'code' in error &&
				error.code === 'ERR_CANCELED'
			) {
				throw error;
			}

			throw this.handleError(error);
		}
	},

	// Get the creator vesting schedule - GET /keys/:keyId/vesting (#960)
	async getKeyVesting(
		this: CourseServiceHost,
		keyId: string,
		wallet?: string
	): Promise<KeyVestingSchedule> {
		try {
			const response = await this.api.get<APIResponse<KeyVestingSchedule>>(
				`/keys/${keyId}/vesting`,
				{ params: wallet ? { wallet } : undefined }
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},

	// Get the creator's vesting claim history - GET /keys/:keyId/vesting/claims (#960)
	async getKeyVestingClaims(
		this: CourseServiceHost,
		keyId: string,
		wallet: string
	): Promise<KeyVestingClaim[]> {
		try {
			const response = await this.api.get<APIResponse<KeyVestingClaim[]>>(
				`/keys/${keyId}/vesting/claims`,
				{ params: { wallet } }
			);

			const data = response.data.data;

			return Array.isArray(data) ? data : [];
		} catch (error) {
			throw this.handleError(error);
		}
	},

	// Get the external oracle price - GET /keys/:keyId/oracle (#967)
	async getKeyOraclePrice(
		this: CourseServiceHost,
		keyId: string
	): Promise<KeyOraclePrice> {
		try {
			const response = await this.api.get<APIResponse<KeyOraclePrice>>(
				`/keys/${keyId}/oracle`
			);

			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},

	// Get trade cooldown status - GET /keys/:keyId/trade-cooldown (#998)
	async getTradeCooldownStatus(
		this: CourseServiceHost,
		keyId: string
	): Promise<TradeCooldownInfo | null> {
		try {
			const response = await this.api.get<APIResponse<TradeCooldownInfo>>(
				`/keys/${keyId}/trade-cooldown`
			);

			return response.data.data;
		} catch (error: unknown) {
			if (error instanceof ApiError && error.status === 404) {
				// No cooldown concept deployed for this key yet.
				// Treat as no cooldown data so trade buttons stay enabled.
				return null;
			}

			throw this.handleError(error);
		}
	},


	// Get per-wallet trade cooldown - GET /keys/:keyId/cooldown/:wallet (#1653)
	async getKeyWalletCooldown(this: CourseServiceHost, 
		keyId: string,
		wallet: string
	): Promise<KeyWalletCooldownInfo | null> {
		try {
			const response = await this.api.get<APIResponse<KeyWalletCooldownInfo>>(
				`/keys/${encodeURIComponent(keyId)}/cooldown/${encodeURIComponent(wallet)}`
			);

			return response.data.data;
		} catch (error: unknown) {
			if (error instanceof ApiError && error.status === 404) {
				// No cooldown record for this wallet: trading is allowed.
				return null;
			}

			throw this.handleError(error);
		}
	},


	// Get wallet lock-up status - GET /keys/:keyId/lockup/:wallet (#1163)
	async getKeyLockup(
		this: CourseServiceHost,
		keyId: string,
		wallet: string
	): Promise<KeyLockupInfo | null> {
		try {
			const response = await this.api.get<APIResponse<KeyLockupInfo>>(
				`/keys/${keyId}/lockup/${wallet}`
			);

			return response.data.data;
		} catch (error: unknown) {
			if (error instanceof ApiError && error.status === 404) {
				// No lock-up record for this wallet — treat as unlocked so
				// the sell button stays enabled.
				return null;
			}

			throw this.handleError(error);
		}
	},

	// Get price floor info - GET /keys/:keyId/price-floor (#1152)
	async getKeyPriceFloor(
		this: CourseServiceHost,
		keyId: string
	): Promise<KeyPriceFloor | null> {
		try {
			const response = await this.api.get<APIResponse<KeyPriceFloor>>(
				`/keys/${keyId}/price-floor`
			);

			return response.data.data;
		} catch (error: unknown) {
			if (error instanceof ApiError && error.status === 404) {
				return null;
			}

			throw this.handleError(error);
		}
	},

	// Get stake-weighted community flags - GET /keys/:keyId/flags (#1386)
	async getKeyFlags(
		this: CourseServiceHost,
		keyId: string,
		wallet?: string
	): Promise<KeyFlagsStatus | null> {
		try {
			const response = await this.api.get<APIResponse<KeyFlagsStatus>>(
				`/keys/${keyId}/flags`,
				{ params: wallet ? { wallet } : undefined }
			);
			return response.data.data;
		} catch (error: unknown) {
			if (error instanceof ApiError && error.status === 404) {
				return null;
			}
			throw this.handleError(error);
		}
	},

	// Lock a stake and flag a key - POST /keys/:keyId/flags (#1386)
	async flagKey(
		this: CourseServiceHost,
		keyId: string,
		input: {
			reasonCode: KeyFlagReasonCode;
			stakeStroops: number;
			walletAddress: string;
		}
	): Promise<KeyFlagReceipt> {
		try {
			const response = await this.api.post<APIResponse<KeyFlagReceipt>>(
				`/keys/${keyId}/flags`,
				{
					reasonCode: input.reasonCode,
					stakeStroops: input.stakeStroops,
					walletAddress: input.walletAddress,
				}
			);
			const data = response.data.data;
			return {
				...data,
				keyId: data?.keyId ?? keyId,
				walletAddress: data?.walletAddress ?? input.walletAddress,
				reasonCode: data?.reasonCode ?? input.reasonCode,
				stakeStroops: data?.stakeStroops ?? input.stakeStroops,
			};
		} catch (error) {
			throw this.handleError(error);
		}
	},

	// Get creator performance bond status - GET /keys/:keyId/performance-bond (#975)
	async getPerformanceBond(
		this: CourseServiceHost,
		keyId: string
	): Promise<PerformanceBond | null> {
		try {
			const response = await this.api.get<APIResponse<PerformanceBond>>(
				`/keys/${keyId}/performance-bond`
			);

			return response.data.data;
		} catch (error: unknown) {
			if (error instanceof ApiError && error.status === 404) {
				return null;
			}

			throw this.handleError(error);
		}
	},

	/**
	 * Circuit breaker status for a key (#1645).
	 * GET /keys/:keyId/circuit-breaker/status
	 */
	async getKeyCircuitBreakerStatus(
		this: CourseServiceHost,
		keyId: string
	): Promise<KeyCircuitBreakerStatus> {
		try {
			const response = await this.api.get<
				APIResponse<KeyCircuitBreakerStatus>
			>(`/keys/${keyId}/circuit-breaker/status`);

			return response.data.data ?? { status: 'active' };
		} catch (error) {
			throw this.handleError(error);
		}
	},

	/**
	 * Submit a wallet-signed reset for a tripped circuit breaker (#1645).
	 * POST /keys/:keyId/circuit-breaker/reset
	 */
	async resetKeyCircuitBreaker(
		this: CourseServiceHost,
		keyId: string,
		input: ResetKeyCircuitBreakerInput
	): Promise<void> {
		try {
			await this.api.post(`/keys/${keyId}/circuit-breaker/reset`, input);
		} catch (error) {
			throw this.handleError(error);
		}
	},
};
