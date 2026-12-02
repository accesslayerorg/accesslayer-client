import { BaseApiService, type APIResponse } from './api.service';
import { creatorKeysContractService } from './creatorKeysContract.service';
import { NO_CONTENT_GATE, type ContentGateConfig } from '@/types/contentGate';
import { resolveContentGateType } from '@/utils/contentGate.utils';

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
	return typeof value === 'object' && value !== null
		? (value as UnknownRecord)
		: {};
}

function asOptionalNumber(value: unknown): number | null {
	if (value == null || value === '') return null;
	const parsed = typeof value === 'number' ? value : Number(value);
	if (!Number.isFinite(parsed) || parsed <= 0) return null;
	return parsed;
}

/**
 * Normalises the gate payload into a {@link ContentGateConfig}.
 *
 * A payload without a usable gate type means "no gate" — the content is open
 * until the creator configures otherwise.
 */
export function normalizeContentGateConfig(value: unknown): ContentGateConfig {
	const raw = asRecord(value);
	const gateType = resolveContentGateType(
		raw.gateType ?? raw.gate_type ?? raw.type ?? raw.mode
	);

	return {
		gateType: gateType ?? 'none',
		thresholdAmount:
			gateType === 'threshold'
				? asOptionalNumber(
						raw.thresholdAmount ??
							raw.threshold_amount ??
							raw.threshold ??
							raw.minimumAmount ??
							raw.minimum_amount ??
							raw.minimumHolding ??
							raw.amount
					)
				: null,
	};
}

class ContentGateService extends BaseApiService {
	/**
	 * Current content gate configuration for a key:
	 * GET /keys/:keyId/gate (#1207).
	 */
	async getGateConfig(keyId: string): Promise<ContentGateConfig> {
		try {
			const response = await this.api.get<APIResponse<unknown>>(
				`/keys/${encodeURIComponent(keyId)}/gate`
			);

			return normalizeContentGateConfig(response.data.data);
		} catch (error) {
			const apiError = this.handleError(error);
			// The endpoint may not be deployed yet; an unconfigured key has no
			// gate, so the section stays hidden.
			if (apiError.status === 404) {
				return { ...NO_CONTENT_GATE };
			}
			throw apiError;
		}
	}

	/**
	 * Reads the on-chain `check_access` decision for a wallet (#1207).
	 */
	async checkAccess(keyId: string, walletAddress: string) {
		const result = await creatorKeysContractService.check_access({
			creatorId: keyId,
			walletAddress,
		});

		return {
			allowed: result.allowed,
			reason: result.reason ?? null,
		};
	}
}

export const contentGateService = new ContentGateService();

/** Convenience wrapper for reading a key's content gate configuration. */
export function fetchContentGateConfig(
	keyId: string
): Promise<ContentGateConfig> {
	return contentGateService.getGateConfig(keyId);
}

/** Convenience wrapper for the contract access check. */
export function checkContentGateAccess(
	keyId: string,
	walletAddress: string
): Promise<{ allowed: boolean; reason: string | null }> {
	return contentGateService.checkAccess(keyId, walletAddress);
}
