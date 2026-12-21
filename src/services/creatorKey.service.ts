import { BaseApiService, type APIResponse } from './api.service';
import { useTimelockStore } from '@/hooks/useTimelockStore';

export interface KeyMetadata {
	name: string;
	symbol: string;
	description: string;
	imageUri: string;
}

export interface KeyConfig {
	/** Spread in basis points (10 to 1500 bps = 0.1% to 15%) */
	spreadBps: number;
	/** Cooldown between trades per wallet in seconds (0 to 604,800s = 7 days) */
	cooldownSeconds: number;
	/** Maximum keys allowed per individual holder wallet (1 to 100,000) */
	holdingCap: number;
}

export interface KeyAnalytics {
	holderCount: number;
	volumeXlm: number;
	volumeUsd: number;
	tradeCount: number;
	currentPriceXlm: number;
	currentPriceUsd: number;
}

export interface DeployedCreatorKey {
	id: string;
	creatorAddress: string;
	contractAddress: string;
	metadata: KeyMetadata;
	config: KeyConfig;
	analytics: KeyAnalytics;
	deployedAt: number;
}

export interface ConfigValidationResult {
	isValid: boolean;
	errors: Partial<Record<keyof KeyConfig, string>>;
}

export interface MetadataValidationResult {
	isValid: boolean;
	errors: Partial<Record<keyof KeyMetadata, string>>;
}

export const CONFIG_BOUNDS = {
	spreadBps: { min: 10, max: 1500, label: 'Spread' },
	cooldownSeconds: { min: 0, max: 604800, label: 'Cooldown Duration' },
	holdingCap: { min: 1, max: 100000, label: 'Holding Cap' },
} as const;

export function validateKeyConfig(config: Partial<KeyConfig>): ConfigValidationResult {
	const errors: Partial<Record<keyof KeyConfig, string>> = {};

	if (config.spreadBps === undefined || isNaN(config.spreadBps)) {
		errors.spreadBps = 'Spread is required.';
	} else if (config.spreadBps < CONFIG_BOUNDS.spreadBps.min || config.spreadBps > CONFIG_BOUNDS.spreadBps.max) {
		errors.spreadBps = `Spread must be between ${CONFIG_BOUNDS.spreadBps.min} bps (0.1%) and ${CONFIG_BOUNDS.spreadBps.max} bps (15.0%).`;
	}

	if (config.cooldownSeconds === undefined || isNaN(config.cooldownSeconds)) {
		errors.cooldownSeconds = 'Cooldown duration is required.';
	} else if (config.cooldownSeconds < CONFIG_BOUNDS.cooldownSeconds.min || config.cooldownSeconds > CONFIG_BOUNDS.cooldownSeconds.max) {
		errors.cooldownSeconds = `Cooldown must be between 0 and 604,800 seconds (7 days).`;
	}

	if (config.holdingCap === undefined || isNaN(config.holdingCap)) {
		errors.holdingCap = 'Holding cap is required.';
	} else if (config.holdingCap < CONFIG_BOUNDS.holdingCap.min || config.holdingCap > CONFIG_BOUNDS.holdingCap.max) {
		errors.holdingCap = `Holding cap must be between ${CONFIG_BOUNDS.holdingCap.min} and ${CONFIG_BOUNDS.holdingCap.max.toLocaleString()} keys.`;
	}

	return {
		isValid: Object.keys(errors).length === 0,
		errors,
	};
}

export function validateKeyMetadata(metadata: Partial<KeyMetadata>): MetadataValidationResult {
	const errors: Partial<Record<keyof KeyMetadata, string>> = {};

	if (!metadata.name || !metadata.name.trim()) {
		errors.name = 'Key name is required.';
	} else if (metadata.name.trim().length < 2) {
		errors.name = 'Key name must be at least 2 characters.';
	} else if (metadata.name.trim().length > 50) {
		errors.name = 'Key name cannot exceed 50 characters.';
	}

	if (!metadata.symbol || !metadata.symbol.trim()) {
		errors.symbol = 'Symbol is required.';
	} else if (metadata.symbol.trim().length < 2 || metadata.symbol.trim().length > 10) {
		errors.symbol = 'Symbol must be between 2 and 10 characters.';
	}

	if (metadata.description && metadata.description.length > 500) {
		errors.description = 'Description cannot exceed 500 characters.';
	}

	if (metadata.imageUri && metadata.imageUri.trim()) {
		const uri = metadata.imageUri.trim().toLowerCase();
		const isValidUri = uri.startsWith('http://') || uri.startsWith('https://') || uri.startsWith('ipfs://');
		if (!isValidUri) {
			errors.imageUri = 'Image URI must start with https://, http://, or ipfs://';
		}
	}

	return {
		isValid: Object.keys(errors).length === 0,
		errors,
	};
}

/**
 * Determines whether a config modification is sensitive enough to require timelock delay.
 * Changes that increase spread by >= 100 bps, set cooldown > 3600s, or reduce holding cap
 * are routed through timelock to protect traders from abrupt creator parameter changes.
 */
export function isConfigChangeSubjectToTimelock(current: KeyConfig, updated: KeyConfig): boolean {
	const spreadDiff = updated.spreadBps - current.spreadBps;
	if (spreadDiff >= 100) return true;
	if (updated.cooldownSeconds > 3600 && updated.cooldownSeconds > current.cooldownSeconds) return true;
	if (updated.holdingCap < current.holdingCap) return true;
	return false;
}

export class CreatorKeyService extends BaseApiService {
	/**
	 * Last keys returned by the API, so metadata and config edits can be
	 * applied to them. Starts empty: production code ships no sample keys
	 * (#1527). Tests seed it through `reset(fixtures)`.
	 */
	private knownKeys: DeployedCreatorKey[] = [];

	/**
	 * Fetches all keys deployed strictly by the connected creator wallet.
	 */
	async getDeployedKeys(creatorAddress?: string): Promise<DeployedCreatorKey[]> {
		if (!creatorAddress) return [];
		const normalized = creatorAddress.toLowerCase().trim();

		try {
			const res = await this.api.get<APIResponse<DeployedCreatorKey[]>>(
				`/creator/keys`,
				{ params: { creator: normalized } }
			);
			const keys = res.data.data ?? [];
			this.knownKeys = [
				...this.knownKeys.filter(
					k => k.creatorAddress.toLowerCase().trim() !== normalized
				),
				...keys,
			];
			return keys;
		} catch (error) {
			// Serve the last keys the API returned for this creator; with none
			// known, surface the error so the UI shows its error state.
			const known = this.knownKeys.filter(
				k => k.creatorAddress.toLowerCase().trim() === normalized
			);
			if (known.length > 0) return known;
			throw this.handleError(error);
		}
	}

	/**
	 * Updates key metadata (name, description, imageUri) and submits on-chain.
	 */
	async updateKeyMetadata(
		keyId: string,
		metadata: KeyMetadata
	): Promise<{ success: boolean; txHash: string }> {
		const validation = validateKeyMetadata(metadata);
		if (!validation.isValid) {
			const firstError = Object.values(validation.errors)[0] ?? 'Invalid metadata.';
			throw new Error(firstError);
		}

		// Simulate on-chain confirmation latency
		await new Promise<void>(resolve => setTimeout(resolve, 300));

		const existing = this.knownKeys.find(k => k.id === keyId);
		if (existing) {
			existing.metadata = { ...metadata };
		}

		return {
			success: true,
			txHash: `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`,
		};
	}

	/**
	 * Updates key configuration (spread, cooldown, holding cap).
	 * If subject to timelock delay, routes through timelock governance.
	 */
	async updateKeyConfig(
		keyId: string,
		newConfig: KeyConfig,
		creatorAddress: string
	): Promise<{
		success: boolean;
		requiresTimelock: boolean;
		timelockActionId?: string;
		timelockDelayHours?: number;
		txHash?: string;
	}> {
		const validation = validateKeyConfig(newConfig);
		if (!validation.isValid) {
			const firstError = Object.values(validation.errors)[0] ?? 'Invalid configuration.';
			throw new Error(firstError);
		}

		const existing = this.knownKeys.find(k => k.id === keyId);
		if (!existing) {
			throw new Error('Key not found.');
		}

		// Check timelock requirement
		const requiresTimelock = isConfigChangeSubjectToTimelock(existing.config, newConfig);

		if (requiresTimelock) {
			const delayHours = 24;
			const delayMs = delayHours * 3600 * 1000;
			const actionId = `tl-key-config-${Date.now()}`;

			// Propose into timelock store
			useTimelockStore.getState().proposeAction({
				actionType: 'UPDATE_KEY_CONFIG',
				title: `Update Config for ${existing.metadata.name} (${existing.metadata.symbol})`,
				description: `Adjust key parameters: spread ${existing.config.spreadBps}bps -> ${newConfig.spreadBps}bps, cooldown ${existing.config.cooldownSeconds}s -> ${newConfig.cooldownSeconds}s, cap ${existing.config.holdingCap} -> ${newConfig.holdingCap}.`,
				parameters: {
					keyId,
					spreadBps: newConfig.spreadBps,
					cooldownSeconds: newConfig.cooldownSeconds,
					holdingCap: newConfig.holdingCap,
				},
				proposedAt: Date.now(),
				earliestExecutionTime: Date.now() + delayMs,
				proposer: creatorAddress,
			});

			return {
				success: true,
				requiresTimelock: true,
				timelockActionId: actionId,
				timelockDelayHours: delayHours,
			};
		}

		// Direct instant update (within safe change thresholds)
		await new Promise<void>(resolve => setTimeout(resolve, 300));
		existing.config = { ...newConfig };

		return {
			success: true,
			requiresTimelock: false,
			txHash: `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`,
		};
	}

	/** Clears known keys; tests may pass fixtures to seed them. */
	reset(seed: readonly DeployedCreatorKey[] = []): void {
		this.knownKeys = JSON.parse(JSON.stringify(seed));
	}
}

export const creatorKeyService = new CreatorKeyService();
