import { BaseApiService, type APIResponse } from './api.service';

export const KEY_ACL_ROLES = ['MODERATOR', 'DISTRIBUTOR', 'ANALYST'] as const;
export type KeyAclRole = (typeof KEY_ACL_ROLES)[number];
export type KeyRoleType = KeyAclRole | 'CREATOR';

export const KEY_ACL_ROLE_LABELS: Record<KeyAclRole, string> = {
	MODERATOR: 'Moderator',
	DISTRIBUTOR: 'Distributor',
	ANALYST: 'Analyst',
};

export interface KeyRoleHolder {
	id: string;
	wallet: string;
	role: KeyRoleType;
	grantedAt: string;
	grantedBy?: string;
}

export interface GrantKeyRoleInput {
	wallet: string;
	role: KeyAclRole;
}

export interface RevokeKeyRoleInput {
	wallet: string;
	role: KeyRoleType;
}

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord {
	return typeof value === 'object' && value !== null
		? (value as UnknownRecord)
		: {};
}

function normalizeRole(value: unknown): KeyRoleType {
	const upper = String(value ?? '')
		.trim()
		.toUpperCase();
	if (
		upper === 'MODERATOR' ||
		upper === 'DISTRIBUTOR' ||
		upper === 'ANALYST' ||
		upper === 'CREATOR'
	) {
		return upper;
	}
	return 'MODERATOR';
}

export function normalizeKeyRoleHolder(raw: unknown, index = 0): KeyRoleHolder {
	const record = asRecord(raw);
	const wallet = String(
		record.wallet ?? record.walletAddress ?? record.address ?? ''
	).trim();
	const role = normalizeRole(record.role);
	const grantedAt = String(
		record.grantedAt ??
			record.createdAt ??
			record.assignedAt ??
			new Date().toISOString()
	);
	const grantedBy =
		typeof record.grantedBy === 'string' && record.grantedBy.trim()
			? record.grantedBy.trim()
			: undefined;

	return {
		id: String(record.id ?? `${wallet}-${role}-${index}`),
		wallet,
		role,
		grantedAt,
		...(grantedBy ? { grantedBy } : {}),
	};
}

export function normalizeKeyRolesResponse(raw: unknown): KeyRoleHolder[] {
	const record = asRecord(raw);
	const list = Array.isArray(raw)
		? raw
		: Array.isArray(record.roles)
			? record.roles
			: Array.isArray(record.data)
				? record.data
				: [];

	return list
		.map((item, idx) => normalizeKeyRoleHolder(item, idx))
		.filter(item => item.wallet.length > 0);
}

class KeyRolesService extends BaseApiService {
	async getKeyRoles(keyId: string): Promise<KeyRoleHolder[]> {
		try {
			const response = await this.api.get<APIResponse<unknown> | unknown>(
				`/keys/${encodeURIComponent(keyId)}/roles`
			);
			const envelope = asRecord(response.data);
			const payload =
				envelope.data !== undefined ? envelope.data : response.data;
			return normalizeKeyRolesResponse(payload);
		} catch (error) {
			throw this.handleError(error);
		}
	}

	async grantKeyRole(
		keyId: string,
		input: GrantKeyRoleInput
	): Promise<KeyRoleHolder> {
		const wallet = input.wallet.trim();
		try {
			const response = await this.api.post<APIResponse<unknown> | unknown>(
				`/keys/${encodeURIComponent(keyId)}/roles`,
				{
					wallet,
					role: input.role,
				}
			);
			const envelope = asRecord(response.data);
			const payload =
				envelope.data !== undefined ? envelope.data : response.data;
			const normalized = normalizeKeyRoleHolder(payload);
			return {
				...normalized,
				wallet: normalized.wallet || wallet,
				role: normalized.wallet ? normalized.role : input.role,
			};
		} catch (error) {
			throw this.handleError(error);
		}
	}

	async revokeKeyRole(
		keyId: string,
		input: RevokeKeyRoleInput
	): Promise<void> {
		const wallet = input.wallet.trim();
		try {
			await this.api.delete(`/keys/${encodeURIComponent(keyId)}/roles`, {
				data: {
					wallet,
					role: input.role,
				},
			});
		} catch (error) {
			throw this.handleError(error);
		}
	}
}

export const keyRolesService = new KeyRolesService();

export function fetchKeyRoles(keyId: string): Promise<KeyRoleHolder[]> {
	return keyRolesService.getKeyRoles(keyId);
}
