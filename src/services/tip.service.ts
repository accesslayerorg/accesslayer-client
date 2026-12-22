import { BaseApiService, type APIResponse } from './api.service';
import type { Tip } from '@/types/tip.types';

// In-memory store for tips by creatorId to guarantee immediate consistency across the session
const tipsStore = new Map<string, Tip[]>();

class TipService extends BaseApiService {
	/**
	 * Pins tip message text to IPFS and returns the content hash.
	 * If message is empty, returns empty string.
	 */
	async uploadTipMessage(message?: string): Promise<string> {
		if (!message || message.trim() === '') {
			return '';
		}

		try {
			const response = await this.api.post<APIResponse<{ hash: string }>>(
				'/ipfs/pin',
				{ content: message.trim() }
			);
			return response.data?.data?.hash ?? this.generateFallbackCid(message);
		} catch {
			// Derive a local content id if IPFS endpoint is not available
			return this.generateFallbackCid(message);
		}
	}

	/**
	 * Generates a fallback IPFS CID for offline / testing environments.
	 */
	private generateFallbackCid(content: string): string {
		let hash = 0;
		for (let i = 0; i < content.length; i++) {
			hash = (hash << 5) - hash + content.charCodeAt(i);
			hash |= 0;
		}
		const hex = Math.abs(hash).toString(16).padStart(8, '0');
		return `bafkreitipmsg${hex}${Date.now().toString(16)}`;
	}

	/**
	 * Fetches the recent tips for a creator (last 10 tips, newest first).
	 */
	async getRecentTips(creatorId: string): Promise<Tip[]> {
		try {
			const response = await this.api.get<APIResponse<Tip[]>>(
				`/creators/${creatorId}/tips`
			);
			if (response.data?.data && Array.isArray(response.data.data)) {
				const remoteTips = response.data.data;
				const localTips = tipsStore.get(creatorId) || [];
				// Merge remote with any newly added local tips, deduplicating by id
				const map = new Map<string, Tip>();
				[...localTips, ...remoteTips].forEach(tip => map.set(tip.id, tip));
				const merged = Array.from(map.values())
					.sort((a, b) => b.timestamp - a.timestamp)
					.slice(0, 10);
				tipsStore.set(creatorId, merged);
				return merged;
			}
		} catch (error) {
			// Tips confirmed in this session are real; keep showing them. With
			// none, surface the error instead of inventing sample tips (#1527).
			const local = tipsStore.get(creatorId) ?? [];
			if (local.length > 0) return local.slice(0, 10);
			throw this.handleError(error);
		}

		return (tipsStore.get(creatorId) ?? []).slice(0, 10);
	}

	/**
	 * Fetches the creator's tip ledger directly from the backend without the
	 * in-memory store or seeded sample tips. Used by surfaces that must report
	 * real earnings only (#1258).
	 */
	async getTipsForCreator(creatorId: string): Promise<Tip[]> {
		try {
			const response = await this.api.get<APIResponse<Tip[]>>(
				`/creators/${creatorId}/tips`
			);
			const tips = response.data?.data;
			if (!Array.isArray(tips)) return [];
			return [...tips].sort((a, b) => b.timestamp - a.timestamp);
		} catch (error) {
			throw this.handleError(error);
		}
	}

	/**
	 * Records a newly confirmed tip into the local feed cache.
	 */
	recordTip(tip: Tip): Tip[] {
		const existing = tipsStore.get(tip.creatorId) || [];
		const updated = [tip, ...existing.filter(t => t.id !== tip.id)].slice(
			0,
			10
		);
		tipsStore.set(tip.creatorId, updated);
		return updated;
	}

	/**
	 * Clears tip store (primarily for test resets).
	 */
	clearStore(): void {
		tipsStore.clear();
	}
}

export const tipService = new TipService();
