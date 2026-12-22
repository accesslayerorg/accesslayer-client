import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet, mockPost, mockDelete } = vi.hoisted(() => ({
	mockGet: vi.fn(),
	mockPost: vi.fn(),
	mockDelete: vi.fn(),
}));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			post: mockPost,
			delete: mockDelete,
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (err: unknown): boolean =>
			err !== null &&
			typeof err === 'object' &&
			(err as Record<string, unknown>).isAxiosError === true,
	},
}));

import { ApiError, BaseApiService } from '../api.service';
import { adminPrimaryMethods } from '../admin/admin.primary.methods';

class TestAdminPrimaryService extends BaseApiService {}
Object.assign(TestAdminPrimaryService.prototype, adminPrimaryMethods);
const service = new TestAdminPrimaryService() as TestAdminPrimaryService &
	typeof adminPrimaryMethods;

const CALLER_A = 'CAAACAQDAQCQMBYIBEFAWDANBYHRAEISCMKBKFQXDAMRUGY4DUPB7DRX';
const CALLER_B = 'CD7757P47P5PT6HX6327J47S6HYO73XN5TV6V2PI47TOLZHD4LQ6ACUD';
const ADMIN_WALLET = 'GADMIN7XQ3VJ4W6M5N7P2Q4R6S8T2U4V6W8X2Y4Z6A8B2C4D6E8F2G';

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { success: false, message } },
		config: {},
		message,
	};
}

const MULTI_SIG_ACTION = {
	id: 'action-1',
	type: 'deprecate-key',
	title: 'Deprecate legacy key',
	description: 'Retire KEY-1 after migration',
	payload: 'deprecate:KEY-1',
	target: CALLER_A,
	function: 'deprecate_key',
	params: { keyId: 'KEY-1' },
	createdAt: '2026-12-20T09:00:00.000Z',
	requiredSignatures: 2,
	totalSigners: 3,
	signatures: [
		{
			signer: ADMIN_WALLET,
			signature: 'sig-1',
			signedAt: '2026-12-20T09:05:00.000Z',
		},
	],
};

const TIMELOCK_ACTION = {
	id: 'action-2',
	type: 'set-oracle',
	params: { value: '250' },
	eta: '2026-12-30T12:00:00.000Z',
	status: 'pending' as const,
	queuedAt: '2026-12-20T09:00:00.000Z',
	cancellable: true,
	cancellationDeadline: '2026-12-29T12:00:00.000Z',
};

beforeEach(() => {
	mockGet.mockReset();
	mockPost.mockReset();
	mockDelete.mockReset();
});

describe('adminPrimaryMethods oracle callers', () => {
	it('loads callers from a callers envelope', async () => {
		mockGet.mockResolvedValueOnce(
			ok({
				callers: [
					{ address: CALLER_A, addedAt: '2026-12-01T00:00:00.000Z' },
					CALLER_B,
				],
			})
		);

		const callers = await service.getOracleCallers();

		expect(callers).toEqual([
			{ address: CALLER_A, addedAt: '2026-12-01T00:00:00.000Z' },
			{ address: CALLER_B },
		]);
		expect(mockGet).toHaveBeenCalledWith('/admin/oracle/callers');
	});

	it('returns an empty list for an empty payload', async () => {
		mockGet.mockResolvedValueOnce(ok(null));
		await expect(service.getOracleCallers()).resolves.toEqual([]);
	});

	it('throws an ApiError when the server rejects the request', async () => {
		mockGet.mockRejectedValueOnce(axiosError(401, 'Not authorized'));

		await expect(service.getOracleCallers()).rejects.toMatchObject({
			name: 'ApiError',
			status: 401,
			message: 'Not authorized',
		});
	});

	it('adds an oracle caller and falls back to the submitted address', async () => {
		mockPost.mockResolvedValueOnce(ok({ address: CALLER_A }));
		await expect(service.addOracleCaller(CALLER_A)).resolves.toEqual({
			address: CALLER_A,
		});
		expect(mockPost).toHaveBeenCalledWith('/admin/oracle/callers', {
			address: CALLER_A,
		});

		mockPost.mockResolvedValueOnce(ok(null));
		await expect(service.addOracleCaller(CALLER_B)).resolves.toEqual({
			address: CALLER_B,
		});
	});

	it('throws when adding an invalid oracle caller fails', async () => {
		mockPost.mockRejectedValueOnce(axiosError(400, 'Invalid contract address'));

		await expect(service.addOracleCaller('bad')).rejects.toBeInstanceOf(ApiError);
	});

	it('removes an oracle caller using the encoded address path', async () => {
		mockDelete.mockResolvedValueOnce({});

		await service.removeOracleCaller('CALLER / ONE');

		expect(mockDelete).toHaveBeenCalledWith(
			'/admin/oracle/callers/CALLER%20%2F%20ONE'
		);
	});

	it('throws when removing a missing oracle caller fails', async () => {
		mockDelete.mockRejectedValueOnce(axiosError(404, 'Caller not found'));

		await expect(service.removeOracleCaller(CALLER_A)).rejects.toMatchObject({
			status: 404,
		});
	});
});

describe('adminPrimaryMethods multisig actions', () => {
	it('loads pending actions from the actions envelope', async () => {
		mockGet.mockResolvedValueOnce(
			ok({ actions: [MULTI_SIG_ACTION, { title: 'Invalid row' }] })
		);

		const actions = await service.getPendingMultiSigActions();

		expect(actions).toEqual([
			expect.objectContaining({
				id: 'action-1',
				title: 'Deprecate legacy key',
				requiredSignatures: 2,
				totalSigners: 3,
			}),
		]);
		expect(mockGet).toHaveBeenCalledWith('/admin/multisig/actions/pending');
	});

	it('loads completed actions from the history endpoint', async () => {
		mockGet.mockResolvedValueOnce(
			ok({
				data: [
					{
						...MULTI_SIG_ACTION,
						executedAt: '2026-12-21T10:00:00.000Z',
					},
				],
			})
		);

		const history = await service.getMultiSigHistory();

		expect(history[0]).toMatchObject({
			id: 'action-1',
			executedAt: '2026-12-21T10:00:00.000Z',
		});
		expect(mockGet).toHaveBeenCalledWith('/admin/multisig/actions/history');
	});

	it('returns an empty list when no multisig actions exist', async () => {
		mockGet.mockResolvedValueOnce(ok(null));
		await expect(service.getPendingMultiSigActions()).resolves.toEqual([]);
	});

	it('throws when loading multisig actions fails', async () => {
		mockGet.mockRejectedValueOnce(axiosError(500, 'Indexer unavailable'));

		await expect(service.getMultiSigHistory()).rejects.toMatchObject({
			status: 500,
			message: 'Indexer unavailable',
		});
	});

	it('submits a wallet signature for an encoded action id', async () => {
		mockPost.mockResolvedValueOnce(
			ok({
				action: {
					...MULTI_SIG_ACTION,
					signatures: [
						...MULTI_SIG_ACTION.signatures,
						{
							signer: ADMIN_WALLET,
							signature: 'sig-2',
							signedAt: '2026-12-20T09:06:00.000Z',
						},
					],
				},
			})
		);

		const action = await service.signMultiSigAction(
			'action / 1',
			'sig-2',
			ADMIN_WALLET
		);

		expect(mockPost).toHaveBeenCalledWith(
			'/admin/multisig/actions/action%20%2F%201/sign',
			{ signature: 'sig-2', signer: ADMIN_WALLET }
		);
		expect(action?.signatures).toHaveLength(2);
	});

	it('returns null when signing gets no usable action back', async () => {
		mockPost.mockResolvedValueOnce(ok(null));
		await expect(
			service.signMultiSigAction('action-1', 'sig-2', ADMIN_WALLET)
		).resolves.toBeNull();
	});

	it('executes an approved action and normalizes the response', async () => {
		mockPost.mockResolvedValueOnce(ok({ ...MULTI_SIG_ACTION, executedAt: '2026-12-21T10:00:00.000Z' }));

		const action = await service.executeMultiSigAction('action-1');

		expect(mockPost).toHaveBeenCalledWith(
			'/admin/multisig/actions/action-1/execute'
		);
		expect(action?.executedAt).toBe('2026-12-21T10:00:00.000Z');
	});

	it('throws when a signature is rejected by the server', async () => {
		mockPost.mockRejectedValueOnce(axiosError(409, 'Action already executed'));

		await expect(
			service.signMultiSigAction('action-1', 'sig-2', ADMIN_WALLET)
		).rejects.toMatchObject({ status: 409, message: 'Action already executed' });
	});
});

describe('adminPrimaryMethods timelock actions', () => {
	it('loads pending and historical timelock actions', async () => {
		mockGet
			.mockResolvedValueOnce(ok([TIMELOCK_ACTION]))
			.mockResolvedValueOnce(
				ok({
					actions: [
						{
							...TIMELOCK_ACTION,
							id: 'action-3',
							status: 'executed',
							executedAt: '2026-12-30T12:01:00.000Z',
						},
					],
				})
			);

		const pending = await service.getPendingTimelockActions();
		const history = await service.getTimelockHistory();

		expect(pending).toEqual([TIMELOCK_ACTION]);
		expect(history[0]).toMatchObject({
			id: 'action-3',
			status: 'executed',
		});
		expect(mockGet.mock.calls.map(([url]) => url)).toEqual([
			'/admin/timelock/actions/pending',
			'/admin/timelock/actions/history',
		]);
	});

	it('treats an empty timelock payload as an empty list', async () => {
		mockGet.mockResolvedValueOnce(ok(null));
		await expect(service.getPendingTimelockActions()).resolves.toEqual([]);
	});

	it('cancels a timelock action using the encoded id', async () => {
		mockPost.mockResolvedValueOnce(ok(null));

		await service.cancelTimelockAction('action / two');

		expect(mockPost).toHaveBeenCalledWith(
			'/admin/timelock/actions/action%20%2F%20two/cancel'
		);
	});

	it('throws when cancelling a timelock action fails', async () => {
		mockPost.mockRejectedValueOnce(axiosError(403, 'Cancellation deadline passed'));

		await expect(
			service.cancelTimelockAction('action-2')
		).rejects.toMatchObject({ status: 403 });
	});
});

describe('adminPrimaryMethods ACL', () => {
	it('loads the ACL whitelist and history', async () => {
		const contracts = [
			{ address: CALLER_A, functions: ['swap', 'mint'], addedAt: '2026-12-01T00:00:00.000Z' },
		];
		const history = [
			{
				id: 'evt-1',
				type: 'add' as const,
				address: CALLER_A,
				functions: ['swap', 'mint'],
				timestamp: '2026-12-01T00:00:00.000Z',
				admin: ADMIN_WALLET,
			},
		];
		mockGet
			.mockResolvedValueOnce(ok(contracts))
			.mockResolvedValueOnce(ok(history));

		await expect(service.getAclWhitelist()).resolves.toEqual(contracts);
		await expect(service.getAclHistory()).resolves.toEqual(history);
		expect(mockGet).toHaveBeenCalledWith('/admin/acl/whitelist');
		expect(mockGet).toHaveBeenCalledWith('/admin/acl/history');
	});

	it('returns empty ACL lists when the payload is null', async () => {
		mockGet.mockResolvedValueOnce(ok(null));
		await expect(service.getAclWhitelist()).resolves.toEqual([]);
		mockGet.mockResolvedValueOnce(ok(null));
		await expect(service.getAclHistory()).resolves.toEqual([]);
	});

	it('adds a contract with its allowed functions', async () => {
		mockPost.mockResolvedValueOnce(
			ok({
				address: CALLER_A,
				functions: ['swap'],
				addedAt: '2026-12-22T10:00:00.000Z',
			})
		);

		const contract = await service.addAclContract(CALLER_A, ['swap']);

		expect(mockPost).toHaveBeenCalledWith('/admin/acl/whitelist', {
			address: CALLER_A,
			functions: ['swap'],
		});
		expect(contract.addedAt).toBe('2026-12-22T10:00:00.000Z');
	});

	it('builds a contract when the server returns no body data', async () => {
		mockPost.mockResolvedValueOnce(ok(null));

		const contract = await service.addAclContract(CALLER_B, ['transfer']);

		expect(contract).toMatchObject({
			address: CALLER_B,
			functions: ['transfer'],
		});
		expect(contract.addedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
	});

	it('removes a contract using the encoded address', async () => {
		mockDelete.mockResolvedValueOnce(ok(null));

		await service.removeAclContract('C / contract');

		expect(mockDelete).toHaveBeenCalledWith(
			'/admin/acl/whitelist/C%20%2F%20contract'
		);
	});

	it('throws when an ACL change is rejected', async () => {
		mockPost.mockRejectedValueOnce(axiosError(409, 'Address already whitelisted'));

		await expect(
			service.addAclContract(CALLER_A, ['swap'])
		).rejects.toMatchObject({ status: 409 });
	});
});

describe('adminPrimaryMethods proxy upgrades', () => {
	const STATUS = { logicAddress: CALLER_A, isFrozen: false };
	const PENDING_UPGRADE = {
		id: 'upg-1',
		newImplementation: CALLER_B,
		timelockEndsAt: '2026-12-30T12:00:00.000Z',
		signatures: [
			{ signer: ADMIN_WALLET, signature: 'sig-1', signedAt: '2026-12-20T09:00:00.000Z' },
		],
		requiredSignatures: 2,
		totalSigners: 3,
		payload: 'upgrade:abc',
		createdAt: '2026-12-19T09:00:00.000Z',
	};
	const HISTORY_EVENT = {
		id: 'upg-done-1',
		previousImplementation: CALLER_A,
		newImplementation: CALLER_B,
		executedAt: '2026-12-21T10:00:00.000Z',
		admin: ADMIN_WALLET,
	};

	it('loads proxy status, pending upgrade and upgrade history', async () => {
		mockGet
			.mockResolvedValueOnce(ok(STATUS))
			.mockResolvedValueOnce(ok(PENDING_UPGRADE))
			.mockResolvedValueOnce(ok([HISTORY_EVENT]));

		await expect(service.getUpgradeProxyStatus()).resolves.toEqual(STATUS);
		await expect(service.getPendingUpgrade()).resolves.toEqual(PENDING_UPGRADE);
		await expect(service.getUpgradeHistory()).resolves.toEqual([HISTORY_EVENT]);
		expect(mockGet.mock.calls.map(([url]) => url)).toEqual([
			'/admin/proxy/status',
			'/admin/proxy/pending-upgrade',
			'/admin/proxy/history',
		]);
	});

	it('returns null when no upgrade is pending', async () => {
		mockGet.mockResolvedValueOnce(ok(null));
		await expect(service.getPendingUpgrade()).resolves.toBeNull();
	});

	it('throws a 502 ApiError when proxy status is empty', async () => {
		mockGet.mockResolvedValueOnce(ok(null));

		await expect(service.getUpgradeProxyStatus()).rejects.toMatchObject({
			name: 'ApiError',
			status: 502,
			message: 'Proxy status response was empty',
		});
	});

	it('throws a 502 ApiError when upgrade history is not a list', async () => {
		mockGet.mockResolvedValueOnce(ok({ events: [HISTORY_EVENT] }));

		await expect(service.getUpgradeHistory()).rejects.toMatchObject({
			status: 502,
			message: 'Upgrade history response was not a list',
		});
	});

	it('surfaces upstream proxy errors without rewriting their status', async () => {
		mockGet.mockRejectedValueOnce(axiosError(501, 'Not implemented'));

		await expect(service.getUpgradeProxyStatus()).rejects.toMatchObject({
			status: 501,
			message: 'Not implemented',
		});
	});

	it('executes an upgrade with the signature and signer', async () => {
		mockPost.mockResolvedValueOnce(ok(HISTORY_EVENT));

		const result = await service.executeUpgrade('sig-1', ADMIN_WALLET);

		expect(mockPost).toHaveBeenCalledWith('/admin/proxy/execute', {
			signature: 'sig-1',
			signer: ADMIN_WALLET,
		});
		expect(result).toEqual(HISTORY_EVENT);
	});

	it('returns null when execute returns no event', async () => {
		mockPost.mockResolvedValueOnce(ok(null));
		await expect(service.executeUpgrade('sig-1', ADMIN_WALLET)).resolves.toBeNull();
	});

	it('toggles the emergency freeze and validates the response', async () => {
		mockPost.mockResolvedValueOnce(ok({ ...STATUS, isFrozen: true }));

		const status = await service.toggleEmergencyFreeze(
			true,
			'sig-freeze',
			ADMIN_WALLET
		);

		expect(mockPost).toHaveBeenCalledWith('/admin/proxy/freeze', {
			isFrozen: true,
			signature: 'sig-freeze',
			signer: ADMIN_WALLET,
		});
		expect(status.isFrozen).toBe(true);
	});

	it('throws a 502 ApiError when the freeze response is empty', async () => {
		mockPost.mockResolvedValueOnce(ok(null));

		await expect(
			service.toggleEmergencyFreeze(false, 'sig', ADMIN_WALLET)
		).rejects.toMatchObject({
			status: 502,
			message: 'Proxy status response was empty',
		});
	});

	it('throws when the upgrade execution fails', async () => {
		mockPost.mockRejectedValueOnce(axiosError(403, 'Signature threshold not met'));

		await expect(
			service.executeUpgrade('sig-1', ADMIN_WALLET)
		).rejects.toMatchObject({ status: 403 });
	});
});

describe('adminPrimaryMethods audit log', () => {
	const ENTRY = {
		id: 'log-1',
		actor: ADMIN_WALLET,
		action: 'freeze-key',
		target: 'KEY-1',
		timestamp: '2026-12-21T08:00:00.000Z',
		before: { frozen: false },
		after: { frozen: true },
	};

	it('lists a filtered audit log page with a cursor', async () => {
		mockGet.mockResolvedValueOnce(
			ok({ items: [ENTRY], nextCursor: 'cursor-2' })
		);

		const page = await service.listAuditLog(
			{
				actor: ADMIN_WALLET,
				action: 'freeze-key',
				from: '2026-12-01T00:00:00.000Z',
				to: '2026-12-22T00:00:00.000Z',
			},
			'cursor-1'
		);

		expect(page).toEqual({ items: [ENTRY], nextCursor: 'cursor-2' });
		expect(mockGet).toHaveBeenCalledWith('/admin/audit-log', {
			params: {
				actor: ADMIN_WALLET,
				action: 'freeze-key',
				from: '2026-12-01T00:00:00.000Z',
				to: '2026-12-22T00:00:00.000Z',
				cursor: 'cursor-1',
			},
		});
	});

	it('omits unset filters and returns an empty page for null data', async () => {
		mockGet.mockResolvedValueOnce(ok(null));

		await expect(service.listAuditLog()).resolves.toEqual({
			items: [],
			nextCursor: null,
		});
		expect(mockGet).toHaveBeenCalledWith('/admin/audit-log', { params: {} });
	});

	it('throws when loading the audit log fails', async () => {
		mockGet.mockRejectedValueOnce(axiosError(500, 'Audit store unavailable'));

		await expect(service.listAuditLog({ action: 'freeze-key' })).rejects.toMatchObject({
			status: 500,
		});
	});

	it('exports a filtered audit log CSV with a floored limit', async () => {
		mockGet.mockResolvedValueOnce({
			data: new Blob(['id,actor\nlog-1,GADMIN'], { type: 'text/csv' }),
		});

		const blob = await service.exportAuditLogCsv(
			{ actor: ADMIN_WALLET, action: 'freeze-key' },
			25.9
		);

		expect(mockGet).toHaveBeenCalledWith('/admin/audit-log/export', {
			params: { actor: ADMIN_WALLET, action: 'freeze-key', limit: '25' },
			responseType: 'blob',
		});
		expect(blob).toBeInstanceOf(Blob);
	});

	it('wraps string CSV responses and ignores invalid limits', async () => {
		mockGet.mockResolvedValueOnce({ data: 'id,actor\nlog-1,GADMIN' });

		const blob = await service.exportAuditLogCsv({}, Number.NaN);

		expect(mockGet).toHaveBeenCalledWith('/admin/audit-log/export', {
			params: {},
			responseType: 'blob',
		});
		expect(blob.type).toBe('text/csv;charset=utf-8');
		await expect(blob.text()).resolves.toBe('id,actor\nlog-1,GADMIN');
	});

	it('turns an empty export body into an empty CSV blob', async () => {
		mockGet.mockResolvedValueOnce({ data: null });

		const blob = await service.exportAuditLogCsv({}, 0);

		expect(mockGet).toHaveBeenCalledWith('/admin/audit-log/export', {
			params: {},
			responseType: 'blob',
		});
		await expect(blob.text()).resolves.toBe('');
	});

	it('throws when the audit log export fails', async () => {
		mockGet.mockRejectedValueOnce(axiosError(503, 'Export unavailable'));

		await expect(service.exportAuditLogCsv({})).rejects.toMatchObject({
			status: 503,
		});
	});
});
