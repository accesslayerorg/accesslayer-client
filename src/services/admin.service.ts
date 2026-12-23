// Domain-split admin API. Existing imports keep working through this barrel.
export * from './admin/admin.oracle.types';
export * from './admin/admin.ops.types';
import { BaseApiService } from './api.service';
import { adminPrimaryMethods } from './admin/admin.primary.methods';
import { adminTreasuryMethods } from './admin/admin.treasury.methods';
import type { OracleCaller } from './admin/admin.oracle.types';
import type {
	AclContract,
	AclHistoryEvent,
	UpgradeProxyStatus,
	PendingUpgrade,
	UpgradeHistoryEvent,
	AuditLogFilters,
	AuditLogPage,
} from './admin/admin.ops.types';

class AdminService extends BaseApiService {}
Object.assign(AdminService.prototype, adminPrimaryMethods, adminTreasuryMethods);

export const adminService = new AdminService() as AdminService & typeof adminPrimaryMethods & typeof adminTreasuryMethods;

/**
 * Convenience wrappers exposing the service calls as plain functions so they
 * can be swapped via `vi.spyOn` from component tests without needing to mock
 * the service class instance itself.
 */
export async function fetchOracleCallers(): Promise<OracleCaller[]> {
	return adminService.getOracleCallers();
}

export async function createOracleCaller(
	address: string
): Promise<OracleCaller> {
	return adminService.addOracleCaller(address);
}

export async function deleteOracleCaller(address: string): Promise<void> {
	return adminService.removeOracleCaller(address);
}

export async function fetchAclWhitelist(): Promise<AclContract[]> {
	return adminService.getAclWhitelist();
}

export async function createAclContract(
	address: string,
	functions: string[]
): Promise<AclContract> {
	return adminService.addAclContract(address, functions);
}

export async function deleteAclContract(address: string): Promise<void> {
	return adminService.removeAclContract(address);
}

export async function fetchAclHistory(): Promise<AclHistoryEvent[]> {
	return adminService.getAclHistory();
}

export async function fetchUpgradeProxyStatus(): Promise<UpgradeProxyStatus> {
	return adminService.getUpgradeProxyStatus();
}

export async function fetchPendingUpgrade(): Promise<PendingUpgrade | null> {
	return adminService.getPendingUpgrade();
}

export async function executeUpgradeAction(
	signature: string,
	signer: string
): Promise<UpgradeHistoryEvent | null> {
	return adminService.executeUpgrade(signature, signer);
}

export async function toggleEmergencyFreezeAction(
	isFrozen: boolean,
	signature: string,
	signer: string
): Promise<UpgradeProxyStatus> {
	return adminService.toggleEmergencyFreeze(isFrozen, signature, signer);
}

export async function fetchUpgradeHistory(): Promise<UpgradeHistoryEvent[]> {
	return adminService.getUpgradeHistory();
}

export async function fetchAuditLog(
	filters: AuditLogFilters = {},
	cursor?: string
): Promise<AuditLogPage> {
	return adminService.listAuditLog(filters, cursor);
}

export async function exportAuditLog(
	filters: AuditLogFilters = {},
	limit?: number
): Promise<Blob> {
	return adminService.exportAuditLogCsv(filters, limit);
}
