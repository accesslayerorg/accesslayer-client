import { BaseApiService, type APIResponse } from './api.service';

/** Pool-level staking state for a creator key — GET /keys/:id/staking */
export interface KeyStakingPool {
	/** Current annualised reward rate as a decimal (e.g. 0.12 = 12 % APY). */
	currentRate: number;
	/** Total keys staked across all holders. */
	totalStaked: number;
	/** Whether an unstake cooldown is enforced and its duration in seconds. */
	cooldownSeconds: number;
}

/** Wallet-level staking position for a creator key — GET /keys/:id/staking/:wallet */
export interface KeyStakingPosition {
	/** Keys the wallet currently has staked. */
	stakedAmount: number;
	/** Accrued but unclaimed rewards in XLM. */
	accruedRewards: number;
	/** ISO-8601 timestamp at which the cooldown expires, or null if not in cooldown. */
	cooldownEndsAt: string | null;
}

/** Result of a claim-rewards transaction — POST /keys/:id/staking/:wallet/claim */
export interface KeyStakingClaimResult {
	txHash: string;
	rewardsClaimed: number;
}

/** Result of a stake transaction — POST /keys/:id/staking */
export interface KeyStakingStakeResult {
	txHash: string;
	newStakedAmount: number;
}

/** Result of an unstake transaction — POST /keys/:id/staking/:wallet/unstake */
export interface KeyStakingUnstakeResult {
	txHash: string;
	unstakedAmount: number;
	cooldownEndsAt: string | null;
}

class KeyStakingService extends BaseApiService {
	/** GET /keys/:id/staking — pool-level rate and total staked. */
	async getPool(keyId: string): Promise<KeyStakingPool> {
		const response = await this.api.get<APIResponse<KeyStakingPool>>(
			`/keys/${encodeURIComponent(keyId)}/staking`
		);
		return response.data.data;
	}

	/** GET /keys/:id/staking/:wallet — wallet-scoped position. */
	async getPosition(keyId: string, wallet: string): Promise<KeyStakingPosition> {
		const response = await this.api.get<APIResponse<KeyStakingPosition>>(
			`/keys/${encodeURIComponent(keyId)}/staking/${encodeURIComponent(wallet)}`
		);
		return response.data.data;
	}

	/** POST /keys/:id/staking — stake keys. */
	async stake(
		keyId: string,
		wallet: string,
		amount: number
	): Promise<KeyStakingStakeResult> {
		const response = await this.api.post<APIResponse<KeyStakingStakeResult>>(
			`/keys/${encodeURIComponent(keyId)}/staking`,
			{ wallet, amount }
		);
		return response.data.data;
	}

	/** POST /keys/:id/staking/:wallet/unstake — unstake keys. */
	async unstake(
		keyId: string,
		wallet: string,
		amount: number
	): Promise<KeyStakingUnstakeResult> {
		const response = await this.api.post<APIResponse<KeyStakingUnstakeResult>>(
			`/keys/${encodeURIComponent(keyId)}/staking/${encodeURIComponent(wallet)}/unstake`,
			{ amount }
		);
		return response.data.data;
	}

	/** POST /keys/:id/staking/:wallet/claim — claim accrued rewards. */
	async claimRewards(
		keyId: string,
		wallet: string
	): Promise<KeyStakingClaimResult> {
		const response = await this.api.post<APIResponse<KeyStakingClaimResult>>(
			`/keys/${encodeURIComponent(keyId)}/staking/${encodeURIComponent(wallet)}/claim`,
			{}
		);
		return response.data.data;
	}
}

export const keyStakingService = new KeyStakingService();
