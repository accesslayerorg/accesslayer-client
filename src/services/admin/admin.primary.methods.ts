import { ApiError, type APIResponse } from '../api.service';
import {
  toOracleCallers,
  toMultiSigAction,
  toMultiSigActions,
  toTimelockActions,
  toAuditLogPage,
  type OracleCallersResponse,
  type MultiSigActionsResponse,
} from './admin.helpers';
import type { ServiceHost } from '../serviceHost';
import type { OracleCaller } from './admin.oracle.types';
import type {
  AclContract,
  AclHistoryEvent,
  AuditLogFilters,
  AuditLogPage,
  UpgradeProxyStatus,
  PendingUpgrade,
  UpgradeHistoryEvent,
  MultiSigAction,
  TimelockAction
} from './admin.ops.types';


export const adminPrimaryMethods = {
	/**
	 * List the contract addresses currently approved to call the price
	 * oracle - GET /admin/oracle/callers.
	 */
	async getOracleCallers(this: ServiceHost): Promise<OracleCaller[]> {
		try {
			const response = await this.api.get<
				APIResponse<OracleCallersResponse>
			>('/admin/oracle/callers');

			const raw = response.data.data;
			const candidates =
				raw && typeof raw === 'object' && !Array.isArray(raw)
					? raw.callers
					: raw;

			return toOracleCallers(candidates);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/**
	 * Approve a new contract address to call the price oracle -
	 * POST /admin/oracle/callers.
	 */
	async addOracleCaller(this: ServiceHost, address: string): Promise<OracleCaller> {
		try {
			const response = await this.api.post<APIResponse<OracleCaller>>(
				'/admin/oracle/callers',
				{ address }
			);

			return response.data.data ?? { address };
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/**
	 * Revoke a previously approved contract address -
	 * DELETE /admin/oracle/callers/:address.
	 */
	async removeOracleCaller(this: ServiceHost, address: string): Promise<void> {
		try {
			await this.api.delete(
				`/admin/oracle/callers/${encodeURIComponent(address)}`
			);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** List sensitive governance actions waiting for the 2-of-3 threshold. */
	async getPendingMultiSigActions(this: ServiceHost): Promise<MultiSigAction[]> {
		try {
			const response = await this.api.get<
				APIResponse<MultiSigActionsResponse>
			>('/admin/multisig/actions/pending');
			return toMultiSigActions(response.data.data);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** List completed multi-sig actions for the governance audit trail. */
	async getMultiSigHistory(this: ServiceHost): Promise<MultiSigAction[]> {
		try {
			const response = await this.api.get<
				APIResponse<MultiSigActionsResponse>
			>('/admin/multisig/actions/history');
			return toMultiSigActions(response.data.data);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** Submit a signature created by the connected admin wallet. */
	async signMultiSigAction(this: ServiceHost, 
		actionId: string,
		signature: string,
		signer: string
	): Promise<MultiSigAction | null> {
		try {
			const response = await this.api.post<
				APIResponse<MultiSigAction | { action?: MultiSigAction }>
			>(`/admin/multisig/actions/${encodeURIComponent(actionId)}/sign`, {
				signature,
				signer,
			});
			const raw = response.data.data;
			return toMultiSigAction(
				raw && typeof raw === 'object' && 'action' in raw ? raw.action : raw
			);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** Execute an action after the server has verified the signature threshold. */
	async executeMultiSigAction(this: ServiceHost, 
		actionId: string
	): Promise<MultiSigAction | null> {
		try {
			const response = await this.api.post<
				APIResponse<MultiSigAction | { action?: MultiSigAction }>
			>(`/admin/multisig/actions/${encodeURIComponent(actionId)}/execute`);
			const raw = response.data.data;
			return toMultiSigAction(
				raw && typeof raw === 'object' && 'action' in raw ? raw.action : raw
			);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** List protocol actions waiting for their timelock ETA. */
	async getPendingTimelockActions(this: ServiceHost): Promise<TimelockAction[]> {
		try {
			const response = await this.api.get<APIResponse<unknown>>(
				'/admin/timelock/actions/pending'
			);
			return toTimelockActions(response.data.data);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** List executed and cancelled protocol actions for the audit trail. */
	async getTimelockHistory(this: ServiceHost): Promise<TimelockAction[]> {
		try {
			const response = await this.api.get<APIResponse<unknown>>(
				'/admin/timelock/actions/history'
			);
			return toTimelockActions(response.data.data);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/** Ask the authenticated admin API to submit the on-chain cancel action. */
	async cancelTimelockAction(this: ServiceHost, actionId: string): Promise<void> {
		try {
			await this.api.post(
				`/admin/timelock/actions/${encodeURIComponent(actionId)}/cancel`
			);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	async getAclWhitelist(this: ServiceHost): Promise<AclContract[]> {
		try {
			const response = await this.api.get<APIResponse<AclContract[]>>(
				'/admin/acl/whitelist'
			);
			return response.data.data ?? [];
		} catch (error) {
			throw this.handleError(error);
		}
	},


	async addAclContract(this: ServiceHost, 
		address: string,
		functions: string[]
	): Promise<AclContract> {
		try {
			const response = await this.api.post<APIResponse<AclContract>>(
				'/admin/acl/whitelist',
				{ address, functions }
			);
			return (
				response.data.data ?? {
					address,
					functions,
					addedAt: new Date().toISOString(),
				}
			);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	async removeAclContract(this: ServiceHost, address: string): Promise<void> {
		try {
			await this.api.delete(
				`/admin/acl/whitelist/${encodeURIComponent(address)}`
			);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	async getAclHistory(this: ServiceHost): Promise<AclHistoryEvent[]> {
		try {
			const response =
				await this.api.get<APIResponse<AclHistoryEvent[]>>(
					'/admin/acl/history'
				);
			return response.data.data ?? [];
		} catch (error) {
			throw this.handleError(error);
		}
	},


	async getUpgradeProxyStatus(this: ServiceHost): Promise<UpgradeProxyStatus> {
		// TODO(#1032): Backend endpoint GET /admin/proxy/status is not yet implemented.
		// When the endpoint exists, call `this.api.get<APIResponse<UpgradeProxyStatus>>('/admin/proxy/status')`
		// and return the parsed status. Until then, return a safe empty state so the
		// panel renders without fake data.
		return { logicAddress: null, isFrozen: false };
	},


	async getPendingUpgrade(this: ServiceHost): Promise<PendingUpgrade | null> {
		// TODO(#1032): Backend endpoint GET /admin/proxy/pending-upgrade is not yet implemented.
		// When the endpoint exists, call `this.api.get<APIResponse<PendingUpgrade>>('/admin/proxy/pending-upgrade')`
		// and return the parsed proposal. Until then, return null (no pending upgrade).
		return null;
	},


	async executeUpgrade(this: ServiceHost, 
		signature: string,
		signer: string
	): Promise<UpgradeHistoryEvent | null> {
		// TODO(#1032): Backend endpoint POST /admin/proxy/execute is not yet implemented.
		// When the endpoint exists, call `this.api.post('/admin/proxy/execute', { signature, signer })`
		// and return the parsed result. Until then, throw so the UI can surface the error.
		void signature;
		void signer;
		throw new ApiError(
			'Upgrade execution is not yet available — the backend endpoint POST /admin/proxy/execute has not been implemented.',
			501
		);
	},


	async toggleEmergencyFreeze(this: ServiceHost, 
		isFrozen: boolean,
		signature: string,
		signer: string
	): Promise<UpgradeProxyStatus> {
		// TODO(#1032): Backend endpoint POST /admin/proxy/freeze is not yet implemented.
		// When the endpoint exists, call `this.api.post('/admin/proxy/freeze', { isFrozen, signature, signer })`
		// and return the updated status. Until then, throw so the UI can surface the error.
		void isFrozen;
		void signature;
		void signer;
		throw new ApiError(
			'Emergency freeze toggle is not yet available — the backend endpoint POST /admin/proxy/freeze has not been implemented.',
			501
		);
	},


	async getUpgradeHistory(this: ServiceHost): Promise<UpgradeHistoryEvent[]> {
		// TODO(#1032): Backend endpoint GET /admin/proxy/history is not yet implemented.
		// When the endpoint exists, call `this.api.get<APIResponse<UpgradeHistoryEvent[]>>('/admin/proxy/history')`
		// and return the parsed history. Until then, return an empty array.
		return [];
	},


	/**
	 * Read a page of the privileged-action audit log -
	 * GET /admin/audit-log.
	 */
	async listAuditLog(this: ServiceHost, 
		filters: AuditLogFilters = {},
		cursor?: string
	): Promise<AuditLogPage> {
		try {
			const params: Record<string, string> = {};
			if (filters.actor) params.actor = filters.actor;
			if (filters.action) params.action = filters.action;
			if (filters.from) params.from = filters.from;
			if (filters.to) params.to = filters.to;
			if (cursor) params.cursor = cursor;

			const response = await this.api.get<APIResponse<unknown>>(
				'/admin/audit-log',
				{ params }
			);
			return toAuditLogPage(response.data.data);
		} catch (error) {
			throw this.handleError(error);
		}
	},


	/**
	 * Export the filtered audit log range as CSV -
	 * GET /admin/audit-log/export.
	 */
	async exportAuditLogCsv(this: ServiceHost, 
		filters: AuditLogFilters = {},
		limit?: number
	): Promise<Blob> {
		try {
			const params: Record<string, string> = {};
			if (filters.actor) params.actor = filters.actor;
			if (filters.action) params.action = filters.action;
			if (filters.from) params.from = filters.from;
			if (filters.to) params.to = filters.to;
			if (typeof limit === 'number' && Number.isFinite(limit) && limit > 0) {
				params.limit = String(Math.floor(limit));
			}

			const response = await this.api.get('/admin/audit-log/export', {
				params,
				responseType: 'blob',
			});
			const data = response.data as unknown;
			if (data instanceof Blob) return data;
			if (typeof data === 'string') {
				return new Blob([data], { type: 'text/csv;charset=utf-8' });
			}
			return new Blob([String(data ?? '')], {
				type: 'text/csv;charset=utf-8',
			});
		} catch (error) {
			throw this.handleError(error);
		}
	},
};
