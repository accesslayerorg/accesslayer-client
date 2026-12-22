import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	toAuditLogEntry,
	toAuditLogPage,
	toMultiSigAction,
	toMultiSigActions,
	toOracleCallers,
	toTimelockAction,
	toTimelockActions,
} from '../admin/admin.helpers';

const NOW = new Date('2026-12-22T10:00:00.000Z');
const NOW_ISO = NOW.toISOString();

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
});

afterEach(() => {
	vi.useRealTimers();
});

describe('toOracleCallers', () => {
	it('trims plain address strings and drops blanks', () => {
		expect(toOracleCallers(['  GCALLER1  ', '', '   ', 'GCALLER2'])).toEqual([
			{ address: 'GCALLER1' },
			{ address: 'GCALLER2' },
		]);
	});

	it('keeps addedAt on caller objects and drops invalid entries', () => {
		expect(
			toOracleCallers([
				{ address: ' GCALLER1 ', addedAt: '2026-12-01T00:00:00.000Z' },
				{ address: 42 },
				{ address: '   ' },
				null,
				'GCALLER2',
			])
		).toEqual([
			{ address: 'GCALLER1', addedAt: '2026-12-01T00:00:00.000Z' },
			{ address: 'GCALLER2' },
		]);
	});

	it('returns an empty list for non-array payloads', () => {
		expect(toOracleCallers(null)).toEqual([]);
		expect(toOracleCallers({ callers: ['GCALLER1'] })).toEqual([]);
		expect(toOracleCallers('GCALLER1')).toEqual([]);
	});
});

describe('toMultiSigAction', () => {
	it('normalizes a full action with signatures', () => {
		const action = toMultiSigAction({
			id: 'action-1',
			type: 'deprecate-key',
			title: 'Deprecate legacy key',
			description: 'Retire KEY-1',
			payload: 'deprecate:KEY-1',
			target: 'GCONTRACT',
			function: 'deprecate_key',
			params: { keyId: 'KEY-1' },
			createdAt: '2026-12-20T09:00:00.000Z',
			requiredSignatures: 2,
			totalSigners: 3,
			signatures: [
				{
					signer: 'GADMIN1',
					signature: 'sig-1',
					signedAt: '2026-12-20T09:05:00.000Z',
				},
				{ address: 'GADMIN2', signature: 'sig-2' },
				{ signer: 'GADMIN3' },
				{ signer: '', signature: 'bad' },
				null,
			],
			executedAt: '2026-12-21T09:00:00.000Z',
		});

		expect(action).toEqual({
			id: 'action-1',
			type: 'deprecate-key',
			title: 'Deprecate legacy key',
			description: 'Retire KEY-1',
			payload: 'deprecate:KEY-1',
			target: 'GCONTRACT',
			function: 'deprecate_key',
			params: { keyId: 'KEY-1' },
			createdAt: '2026-12-20T09:00:00.000Z',
			requiredSignatures: 2,
			totalSigners: 3,
			signatures: [
				{
					signer: 'GADMIN1',
					signature: 'sig-1',
					signedAt: '2026-12-20T09:05:00.000Z',
				},
				{ signer: 'GADMIN2', signature: 'sig-2', signedAt: NOW_ISO },
			],
			executedAt: '2026-12-21T09:00:00.000Z',
		});
	});

	it('fills defaults for a minimal action and clamps the signature thresholds', () => {
		const action = toMultiSigAction({
			id: 'action-2',
			required: 1,
			total: 2,
		});

		expect(action).toMatchObject({
			id: 'action-2',
			type: 'governance',
			title: 'Admin action',
			payload: 'admin-action:action-2',
			createdAt: NOW_ISO,
			requiredSignatures: 2,
			totalSigners: 3,
			signatures: [],
		});
		expect(action?.description).toBeUndefined();
		expect(action?.executedAt).toBeUndefined();
	});

	it('returns null for payloads without a usable id', () => {
		expect(toMultiSigAction(null)).toBeNull();
		expect(toMultiSigAction('action-1')).toBeNull();
		expect(toMultiSigAction({ title: 'Missing id' })).toBeNull();
		expect(toMultiSigAction({ id: '' })).toBeNull();
	});
});

describe('toMultiSigActions', () => {
	it('normalizes arrays and filters out invalid rows', () => {
		const actions = toMultiSigActions([
			{ id: 'a1', title: 'First' },
			null,
			{ title: 'No id' },
			{ id: 'a2', title: 'Second' },
		]);

		expect(actions.map(action => action.id)).toEqual(['a1', 'a2']);
	});

	it('reads actions nested under an actions or data envelope', () => {
		expect(
			toMultiSigActions({ actions: [{ id: 'a1' }] }).map(a => a.id)
		).toEqual(['a1']);
		expect(
			toMultiSigActions({ data: [{ id: 'a2' }] }).map(a => a.id)
		).toEqual(['a2']);
	});

	it('returns an empty list for unusable payloads', () => {
		expect(toMultiSigActions(null)).toEqual([]);
		expect(toMultiSigActions('nope')).toEqual([]);
		expect(toMultiSigActions({ actions: 'nope' })).toEqual([]);
	});
});

describe('toTimelockAction', () => {
	it('converts a numeric eta in seconds to an ISO timestamp', () => {
		const action = toTimelockAction({
			id: 't1',
			type: 'set-oracle',
			params: { value: '250' },
			eta: 1_798_560_000,
			status: 'pending',
			queuedAt: '2026-12-20T09:00:00.000Z',
			cancellable: true,
			cancellationDeadline: '2026-12-30T12:00:00.000Z',
		});

		expect(action).toEqual({
			id: 't1',
			type: 'set-oracle',
			params: { value: '250' },
			eta: new Date(1_798_560_000 * 1000).toISOString(),
			status: 'pending',
			queuedAt: '2026-12-20T09:00:00.000Z',
			executedAt: undefined,
			cancelledAt: undefined,
			cancellable: true,
			cancellationDeadline: '2026-12-30T12:00:00.000Z',
		});
	});

	it('keeps string etas and defaults missing params and flags', () => {
		const action = toTimelockAction({
			id: 't2',
			type: 'set-fee',
			eta: '2026-12-24T10:00:00.000Z',
			status: 'executed',
			executedAt: '2026-12-24T10:01:00.000Z',
			cancellable: 'yes',
		});

		expect(action).toMatchObject({
			id: 't2',
			type: 'set-fee',
			params: {},
			eta: '2026-12-24T10:00:00.000Z',
			status: 'executed',
			executedAt: '2026-12-24T10:01:00.000Z',
			cancellable: false,
		});
	});

	it('returns null for malformed actions', () => {
		expect(toTimelockAction(null)).toBeNull();
		expect(toTimelockAction({ type: 'set-fee', eta: 1, status: 'pending' })).toBeNull();
		expect(
			toTimelockAction({ id: 't3', type: 'set-fee', eta: 1, status: 'unknown' })
		).toBeNull();
		expect(
			toTimelockAction({ id: 't4', type: 'set-fee', status: 'pending' })
		).toBeNull();
	});
});

describe('toTimelockActions', () => {
	it('accepts array, actions envelope and data envelope payloads', () => {
		const row = {
			id: 't1',
			type: 'set-fee',
			eta: '2026-12-24T10:00:00.000Z',
			status: 'cancelled',
			cancelledAt: '2026-12-23T10:00:00.000Z',
		};

		expect(toTimelockActions([row, null])).toHaveLength(1);
		expect(toTimelockActions({ actions: [row] })[0]?.id).toBe('t1');
		expect(toTimelockActions({ data: [row] })[0]?.id).toBe('t1');
	});

	it('returns an empty list for unusable payloads', () => {
		expect(toTimelockActions(null)).toEqual([]);
		expect(toTimelockActions({ actions: 'nope' })).toEqual([]);
	});
});

describe('toAuditLogEntry', () => {
	it('normalizes actor, action, target and before/after snapshots', () => {
		expect(
			toAuditLogEntry({
				id: 'log-1',
				actor: 'GADMIN1',
				action: 'freeze-key',
				target: 'KEY-1',
				timestamp: '2026-12-21T08:00:00.000Z',
				before: { frozen: false },
				after: { frozen: true },
			})
		).toEqual({
			id: 'log-1',
			actor: 'GADMIN1',
			action: 'freeze-key',
			target: 'KEY-1',
			timestamp: '2026-12-21T08:00:00.000Z',
			before: { frozen: false },
			after: { frozen: true },
		});
	});

	it('supports admin, type and createdAt aliases and falls back to now', () => {
		expect(
			toAuditLogEntry({ id: 'log-2', admin: 'GADMIN2', type: 'update-flag' })
		).toEqual({
			id: 'log-2',
			actor: 'GADMIN2',
			action: 'update-flag',
			target: undefined,
			timestamp: NOW_ISO,
			before: undefined,
			after: undefined,
		});
	});

	it('returns null when required fields are missing', () => {
		expect(toAuditLogEntry(null)).toBeNull();
		expect(toAuditLogEntry({ actor: 'GADMIN1', action: 'update-flag' })).toBeNull();
		expect(toAuditLogEntry({ id: '', actor: 'GADMIN1', action: 'update-flag' })).toBeNull();
		expect(toAuditLogEntry({ id: 'log-3', action: 'update-flag' })).toBeNull();
		expect(toAuditLogEntry({ id: 'log-4', actor: 'GADMIN1' })).toBeNull();
	});
});

describe('toAuditLogPage', () => {
	it('reads items and nextCursor from a page payload', () => {
		const page = toAuditLogPage({
			items: [
				{ id: 'log-1', actor: 'GADMIN1', action: 'freeze-key' },
				{ id: 'broken' },
			],
			nextCursor: 'cursor-2',
		});

		expect(page.items).toHaveLength(1);
		expect(page.items[0]).toMatchObject({
			id: 'log-1',
			actor: 'GADMIN1',
			action: 'freeze-key',
			timestamp: NOW_ISO,
		});
		expect(page.nextCursor).toBe('cursor-2');
	});

	it('accepts entries/data arrays and snake_case cursors', () => {
		expect(
			toAuditLogPage({
				entries: [{ id: 'log-1', actor: 'GADMIN1', action: 'a' }],
				next_cursor: 'cursor-3',
			})
		).toMatchObject({ nextCursor: 'cursor-3' });
		expect(
			toAuditLogPage({
				data: [{ id: 'log-2', actor: 'GADMIN2', action: 'b' }],
			})
		).toMatchObject({ nextCursor: null });
	});

	it('returns an empty page for null or malformed payloads', () => {
		expect(toAuditLogPage(null)).toEqual({ items: [], nextCursor: null });
		expect(toAuditLogPage('bad')).toEqual({ items: [], nextCursor: null });
		expect(toAuditLogPage({ items: 'bad' })).toEqual({
			items: [],
			nextCursor: null,
		});
	});
});
