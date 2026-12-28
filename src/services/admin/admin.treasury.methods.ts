import { ApiError, type APIResponse } from '../api.service';
import type { ServiceHost } from '../serviceHost';
import type {
  TreasuryBalance,
  TreasuryDistribution,
  TreasuryFeeCollectedEvent,
  TreasuryDistributionInput,
  TreasuryDistributionSubmission,
  TreasuryFeeSourceBreakdown,
  TreasuryAllocationsPage,
  AllocateFundsInput
} from './admin.oracle.types';


export const adminTreasuryMethods = {

	/** Read the on-chain protocol fee pool via the admin API. */
	async getTreasuryBalance(this: ServiceHost): Promise<TreasuryBalance> {
		try {
			const response = await this.api.get<APIResponse<TreasuryBalance>>(
				'/admin/treasury'
			);
			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** Read completed treasury distributions with recipient breakdowns. */
	async getTreasuryDistributions(this: ServiceHost): Promise<TreasuryDistribution[]> {
		try {
			const response = await this.api.get<
				APIResponse<TreasuryDistribution[]>
			>('/admin/treasury/distributions');
			return response.data.data ?? [];
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** Read recent on-chain FeeCollected event records. */
	async getTreasuryFeeEvents(this: ServiceHost): Promise<TreasuryFeeCollectedEvent[]> {
		try {
			const response = await this.api.get<
				APIResponse<TreasuryFeeCollectedEvent[]>
			>('/admin/treasury/fees');
			return response.data.data ?? [];
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** Read per-source fee breakdown for the treasury donut chart. */
	async getTreasuryFeeBreakdown(this: ServiceHost): Promise<TreasuryFeeSourceBreakdown[]> {
		try {
			const response = await this.api.get<APIResponse<TreasuryFeeSourceBreakdown[]>>(
				'/admin/treasury/fee-breakdown'
			);
			return response.data.data ?? [];
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** Read paginated allocation history. */
	async getTreasuryAllocations(this: ServiceHost, cursor?: string): Promise<TreasuryAllocationsPage> {
		try {
			const params: Record<string, string> = {};
			if (cursor) params.cursor = cursor;
			const response = await this.api.get<APIResponse<TreasuryAllocationsPage>>(
				'/admin/treasury/allocations',
				{ params }
			);
			return response.data.data ?? { items: [], nextCursor: null };
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** Allocate treasury funds to a single destination. */
	async allocateFunds(this: ServiceHost, input: AllocateFundsInput): Promise<{ transactionHash: string }> {
		try {
			const response = await this.api.post<APIResponse<{ transactionHash: string }>>(
				'/admin/treasury/allocate',
				input
			);
			return response.data.data;
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/**
	 * Request a treasury distribution. The admin API must authorize the wallet,
	 * submit the contract transaction, and return its confirmed transaction hash.
	 */
	async distributeTreasuryFees(this: ServiceHost, 
		input: TreasuryDistributionInput
	): Promise<TreasuryDistributionSubmission> {
		try {
			const response = await this.api.post<
				APIResponse<TreasuryDistributionSubmission>
			>('/admin/treasury/distributions', input);
			const result = response.data.data;
			if (
				!result ||
				!Number.isSafeInteger(result.epoch) ||
				result.epoch < 0 ||
				typeof result.transactionHash !== 'string' ||
				result.transactionHash.trim() === ''
			) {
				throw new ApiError(
					'Treasury distribution was not confirmed by the server.',
					502
				);
			}
			return result;
		} catch (error) {
			if (error instanceof ApiError) throw error;
			throw this.handleError(error);
		}
	},
};
