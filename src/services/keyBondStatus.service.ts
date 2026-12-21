import { BaseApiService, type APIResponse } from './api.service';
import type { BondStatusResponse } from '@/utils/bondStatus.utils';

class KeyBondStatusService extends BaseApiService {
	/** Performance bond deposit, slashes and history. GET /keys/:id/bond-status */
	async getBondStatus(keyId: string): Promise<BondStatusResponse> {
		try {
			const response = await this.api.get<APIResponse<BondStatusResponse>>(
				`/keys/${keyId}/bond-status`
			);
			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	}
}

export const keyBondStatusService = new KeyBondStatusService();
