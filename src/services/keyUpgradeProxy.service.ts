// src/services/keyUpgradeProxy.service.ts
import { BaseApiService, type APIResponse } from './api.service';
import { cacheManager } from '@/utils/cache.utils';
import type { KeyUpgradeProxyState } from '@/types/keyUpgradeProxy';

/** A proposal or execution can land at any time, so keep the window short. */
const KEY_UPGRADE_PROXY_CACHE_TTL = 15_000;

/** Cache key shared with the propose, cancel and execute mutations. */
export function keyUpgradeProxyCacheKey(keyId: string): string {
	return `key_upgrade_proxy_${keyId}`;
}

class KeyUpgradeProxyService extends BaseApiService {
	/**
	 * Current implementation, pending upgrade and history for a key.
	 * GET /keys/:keyId/upgrade-proxy
	 */
	async getState(keyId: string): Promise<KeyUpgradeProxyState> {
		const cacheKey = keyUpgradeProxyCacheKey(keyId);
		const cached = cacheManager.get<KeyUpgradeProxyState>(cacheKey);
		if (cached) return cached;

		try {
			const response = await this.api.get<APIResponse<KeyUpgradeProxyState>>(
				`/keys/${encodeURIComponent(keyId)}/upgrade-proxy`
			);
			const data = response.data.data;
			cacheManager.set(cacheKey, data, KEY_UPGRADE_PROXY_CACHE_TTL);
			return data;
		} catch (error) {
			throw this.handleError(error);
		}
	}
}

export const keyUpgradeProxyService = new KeyUpgradeProxyService();
