// src/services/creatorWhitelist.service.ts
import { BaseApiService, type APIResponse } from './api.service';
import { cacheManager } from '@/utils/cache.utils';
import type { WhitelistEntry } from './course.service';

export type { WhitelistEntry };

export interface CreatorWhitelistConfig {
	keyId: string;
	isWhitelistEnabled: boolean;
	entries: WhitelistEntry[];
	/** Whether transfers are restricted to allowlist wallets (#1674). */
	allowlist_enabled?: boolean;
	/** Number of wallets on the transfer allowlist (#1674). */
	allowlist_size?: number;
	/** Minimum transfer lock duration in seconds (#1674). */
	transfer_lock_seconds?: number;
}

/** Fills in the transfer restriction metadata derived from a config. */
function withTransferRestrictionMetadata(
	config: CreatorWhitelistConfig
): CreatorWhitelistConfig {
	const lockSeconds = Number(config.transfer_lock_seconds ?? 0);
	return {
		...config,
		allowlist_enabled:
			config.allowlist_enabled ?? config.isWhitelistEnabled,
		allowlist_size: config.entries.length,
		transfer_lock_seconds:
			Number.isFinite(lockSeconds) && lockSeconds > 0
				? Math.floor(lockSeconds)
				: 0,
	};
}

export interface WhitelistApplicationPayload {
	walletAddress: string;
	message?: string;
}

export interface AllowlistImportInvalidRow {
	rowNumber: number;
	reason: string;
}

export interface AllowlistImportReport {
	created: number;
	updated: number;
	skipped: number;
	fatalErrors: number;
	invalidRows: AllowlistImportInvalidRow[];
}

const WHITELIST_CACHE_TTL = 30_000;

export function whitelistCacheKey(keyId: string): string {
	return `whitelist_${keyId}`;
}

class CreatorWhitelistService extends BaseApiService {
	/**
	 * In-memory state for dev and testing before backend endpoints land.
	 */
	private localStore = new Map<string, CreatorWhitelistConfig>();

	/**
	 * Initializes or retrieves the whitelist configuration for a key.
	 */
	async getWhitelist(
		keyId: string,
		initialData?: {
			isWhitelistEnabled?: boolean;
			entries?: WhitelistEntry[];
			allowlist_enabled?: boolean;
			transfer_lock_seconds?: number;
		}
	): Promise<CreatorWhitelistConfig> {
		const cacheKey = whitelistCacheKey(keyId);
		const cached = cacheManager.get<CreatorWhitelistConfig>(cacheKey);
		if (cached) return withTransferRestrictionMetadata(cached);

		try {
			const response = await this.api.get<
				APIResponse<CreatorWhitelistConfig>
			>(`/keys/${keyId}/whitelist`);
			const data = withTransferRestrictionMetadata(response.data.data);
			cacheManager.set(cacheKey, data, WHITELIST_CACHE_TTL);
			this.localStore.set(keyId, data);
			return data;
		} catch {
			// Fallback to local store or initial data if API not available
			let current = this.localStore.get(keyId);
			if (!current) {
				current = {
					keyId,
					isWhitelistEnabled: initialData?.isWhitelistEnabled ?? true,
					entries: initialData?.entries ?? [],
					allowlist_enabled:
						initialData?.allowlist_enabled ??
						initialData?.isWhitelistEnabled ??
						true,
					transfer_lock_seconds: initialData?.transfer_lock_seconds ?? 0,
				};
				this.localStore.set(keyId, current);
			} else if (initialData?.entries && current.entries.length === 0) {
				current.entries = initialData.entries;
			}
			const normalized = withTransferRestrictionMetadata(current);
			this.localStore.set(keyId, normalized);
			cacheManager.set(cacheKey, normalized, WHITELIST_CACHE_TTL);
			return normalized;
		}
	}

	/**
	 * Adds approved wallet addresses to the creator's early access whitelist.
	 * POST /keys/:keyId/whitelist
	 */
	async addAddresses(
		keyId: string,
		addresses: string[]
	): Promise<CreatorWhitelistConfig> {
		const cacheKey = whitelistCacheKey(keyId);
		try {
			const response = await this.api.post<
				APIResponse<CreatorWhitelistConfig>
			>(`/keys/${keyId}/whitelist`, { addresses });
			const data = withTransferRestrictionMetadata(response.data.data);
			cacheManager.set(cacheKey, data, WHITELIST_CACHE_TTL);
			this.localStore.set(keyId, data);
			return data;
		} catch {
			// Update local fallback store
			const current = await this.getWhitelist(keyId);
			const now = new Date().toISOString();
			const existingWallets = new Set(
				current.entries.map(e => e.walletAddress.toUpperCase())
			);

			const newEntries: WhitelistEntry[] = [];
			for (const addr of addresses) {
				if (!existingWallets.has(addr.toUpperCase())) {
					existingWallets.add(addr.toUpperCase());
					newEntries.push({ walletAddress: addr, addedAt: now });
				}
			}

			const updated = withTransferRestrictionMetadata({
				...current,
				entries: [...current.entries, ...newEntries],
			});
			this.localStore.set(keyId, updated);
			cacheManager.set(cacheKey, updated, WHITELIST_CACHE_TTL);
			return updated;
		}
	}

	/**
	 * Submits an early-access whitelist application for a wallet.
	 * POST /keys/:keyId/whitelist/apply
	 */
	async applyForWhitelistAccess(
		keyId: string,
		payload: WhitelistApplicationPayload
	): Promise<void> {
		try {
			await this.api.post(`/keys/${keyId}/whitelist/apply`, {
				walletAddress: payload.walletAddress,
				message: payload.message ?? '',
			});
		} catch (error) {
			throw this.handleError(error);
		}
	}

	async importCsv(
		keyId: string,
		file: File,
		dryRun: boolean
	): Promise<AllowlistImportReport> {
		try {
			const formData = new FormData();
			formData.append('file', file);
			const response = await this.api.post<
				APIResponse<AllowlistImportReport>
			>(`/keys/${keyId}/whitelist/import`, formData, {
				params: { dryRun },
			});
			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	}

	/**
	 * Removes a wallet address from the creator's early access whitelist.
	 * DELETE /keys/:keyId/whitelist/:address
	 */
	async removeAddress(
		keyId: string,
		address: string
	): Promise<CreatorWhitelistConfig> {
		const cacheKey = whitelistCacheKey(keyId);
		try {
			const response = await this.api.delete<
				APIResponse<CreatorWhitelistConfig>
			>(`/keys/${keyId}/whitelist/${address}`);
			const data = withTransferRestrictionMetadata(response.data.data);
			cacheManager.set(cacheKey, data, WHITELIST_CACHE_TTL);
			this.localStore.set(keyId, data);
			return data;
		} catch {
			const current = await this.getWhitelist(keyId);
			const updated = withTransferRestrictionMetadata({
				...current,
				entries: current.entries.filter(
					e => e.walletAddress.toUpperCase() !== address.toUpperCase()
				),
			});
			this.localStore.set(keyId, updated);
			cacheManager.set(cacheKey, updated, WHITELIST_CACHE_TTL);
			return updated;
		}
	}

	/**
	 * Disables the early access whitelist gate permanently (irreversible).
	 * POST /keys/:keyId/whitelist/disable
	 */
	async disableWhitelist(keyId: string): Promise<CreatorWhitelistConfig> {
		return this.setWhitelistMode(keyId, false);
	}

	/**
	 * Sets the whitelist mode (`set_whitelist_mode`) for a creator key (#1128).
	 */
	async setWhitelistMode(
		keyId: string,
		enabled: boolean
	): Promise<CreatorWhitelistConfig> {
		const cacheKey = whitelistCacheKey(keyId);
		try {
			const endpoint = enabled
				? `/keys/${keyId}/whitelist/enable`
				: `/keys/${keyId}/whitelist/disable`;
			const response = await this.api.post<
				APIResponse<CreatorWhitelistConfig>
			>(endpoint, { enabled });
			const data = withTransferRestrictionMetadata(response.data.data);
			cacheManager.set(cacheKey, data, WHITELIST_CACHE_TTL);
			this.localStore.set(keyId, data);
			return data;
		} catch {
			const current = await this.getWhitelist(keyId);
			const updated = withTransferRestrictionMetadata({
				...current,
				isWhitelistEnabled: enabled,
			});
			this.localStore.set(keyId, updated);
			cacheManager.set(cacheKey, updated, WHITELIST_CACHE_TTL);
			return updated;
		}
	}

	async set_whitelist_mode(
		keyId: string,
		enabled: boolean
	): Promise<CreatorWhitelistConfig> {
		return this.setWhitelistMode(keyId, enabled);
	}

	async add_to_whitelist(
		keyId: string,
		addressOrAddresses: string | string[]
	): Promise<CreatorWhitelistConfig> {
		const list = Array.isArray(addressOrAddresses)
			? addressOrAddresses
			: [addressOrAddresses];
		return this.addAddresses(keyId, list);
	}

	async remove_from_whitelist(
		keyId: string,
		address: string
	): Promise<CreatorWhitelistConfig> {
		return this.removeAddress(keyId, address);
	}

	/**
	 * Persists the transfer lock duration in seconds (#1674).
	 * POST /keys/:keyId/transfer-lock
	 */
	async setTransferLockSeconds(
		keyId: string,
		transferLockSeconds: number
	): Promise<CreatorWhitelistConfig> {
		if (
			!Number.isFinite(transferLockSeconds) ||
			transferLockSeconds < 0
		) {
			throw new Error('Transfer lock seconds must be 0 or greater.');
		}

		const normalizedSeconds = Math.floor(transferLockSeconds);
		const cacheKey = whitelistCacheKey(keyId);

		try {
			const response = await this.api.post<
				APIResponse<CreatorWhitelistConfig>
			>(`/keys/${keyId}/transfer-lock`, {
				transfer_lock_seconds: normalizedSeconds,
			});
			const data = withTransferRestrictionMetadata({
				...response.data.data,
				transfer_lock_seconds: normalizedSeconds,
			});
			cacheManager.set(cacheKey, data, WHITELIST_CACHE_TTL);
			this.localStore.set(keyId, data);
			return data;
		} catch {
			const current = await this.getWhitelist(keyId);
			const updated = withTransferRestrictionMetadata({
				...current,
				transfer_lock_seconds: normalizedSeconds,
			});
			this.localStore.set(keyId, updated);
			cacheManager.set(cacheKey, updated, WHITELIST_CACHE_TTL);
			return updated;
		}
	}

	async set_transfer_lock_seconds(
		keyId: string,
		transferLockSeconds: number
	): Promise<CreatorWhitelistConfig> {
		return this.setTransferLockSeconds(keyId, transferLockSeconds);
	}

	/** Clears local cache and store (useful in test teardown). */
	clearLocalStore(): void {
		this.localStore.clear();
	}
}

export const creatorWhitelistService = new CreatorWhitelistService();
