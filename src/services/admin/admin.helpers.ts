import type { OracleCaller } from './admin.oracle.types';
import type {
  AuditLogEntry,
  AuditLogPage,
  MultiSigAction,
  MultiSigSignature,
  TimelockAction,
} from './admin.ops.types';

export type MultiSigActionsResponse =
	| MultiSigAction[]
	| {
			actions?: MultiSigAction[];
			data?: MultiSigAction[];
	  };

export function toMultiSigAction(raw: unknown): MultiSigAction | null {
	if (!raw || typeof raw !== 'object') return null;
	const value = raw as Record<string, unknown>;
	const id = typeof value.id === 'string' ? value.id : undefined;
	if (!id) return null;

	const rawSignatures = Array.isArray(value.signatures)
		? value.signatures
		: [];
	const signatures = rawSignatures.reduce<MultiSigSignature[]>(
		(result, item) => {
			if (!item || typeof item !== 'object') return result;
			const signature = item as Record<string, unknown>;
			const signer =
				typeof signature.signer === 'string'
					? signature.signer
					: typeof signature.address === 'string'
						? signature.address
						: '';
			if (!signer || typeof signature.signature !== 'string') return result;
			result.push({
				signer,
				signature: signature.signature,
				signedAt:
					typeof signature.signedAt === 'string'
						? signature.signedAt
						: new Date().toISOString(),
			});
			return result;
		},
		[]
	);

	return {
		id,
		type: typeof value.type === 'string' ? value.type : 'governance',
		title: typeof value.title === 'string' ? value.title : 'Admin action',
		description:
			typeof value.description === 'string' ? value.description : undefined,
		payload:
			typeof value.payload === 'string'
				? value.payload
				: `admin-action:${id}`,
		target: typeof value.target === 'string' ? value.target : undefined,
		function: typeof value.function === 'string' ? value.function : undefined,
		params: value.params,
		createdAt:
			typeof value.createdAt === 'string'
				? value.createdAt
				: new Date().toISOString(),
		requiredSignatures: Math.max(
			2,
			typeof value.requiredSignatures === 'number'
				? value.requiredSignatures
				: typeof value.required === 'number'
					? value.required
					: 2
		),
		totalSigners: Math.max(
			3,
			typeof value.totalSigners === 'number'
				? value.totalSigners
				: typeof value.total === 'number'
					? value.total
					: 3
		),
		signatures,
		executedAt:
			typeof value.executedAt === 'string' ? value.executedAt : undefined,
	};
}

export function toMultiSigActions(raw: unknown): MultiSigAction[] {
	const candidates = Array.isArray(raw)
		? raw
		: raw && typeof raw === 'object'
			? ((raw as Record<string, unknown>).actions ??
				(raw as Record<string, unknown>).data)
			: [];
	if (!Array.isArray(candidates)) return [];
	return candidates
		.map(toMultiSigAction)
		.filter((action): action is MultiSigAction => action !== null);
}

export function toTimelockAction(raw: unknown): TimelockAction | null {
	if (!raw || typeof raw !== 'object') return null;
	const value = raw as Record<string, unknown>;
	if (
		typeof value.id !== 'string' ||
		typeof value.type !== 'string' ||
		(value.status !== 'pending' &&
			value.status !== 'executed' &&
			value.status !== 'cancelled')
	) {
		return null;
	}

	const eta = value.eta;
	if (typeof eta !== 'string' && typeof eta !== 'number') return null;

	return {
		id: value.id,
		type: value.type,
		params: value.params ?? {},
		eta: typeof eta === 'number' ? new Date(eta * 1000).toISOString() : eta,
		status: value.status,
		queuedAt: typeof value.queuedAt === 'string' ? value.queuedAt : undefined,
		executedAt:
			typeof value.executedAt === 'string' ? value.executedAt : undefined,
		cancelledAt:
			typeof value.cancelledAt === 'string' ? value.cancelledAt : undefined,
		cancellable: value.cancellable === true,
		cancellationDeadline:
			typeof value.cancellationDeadline === 'string'
				? value.cancellationDeadline
				: undefined,
	};
}

export function toAuditLogEntry(raw: unknown): AuditLogEntry | null {
	if (!raw || typeof raw !== 'object') return null;
	const value = raw as Record<string, unknown>;
	if (typeof value.id !== 'string' || !value.id) return null;

	const actor =
		typeof value.actor === 'string'
			? value.actor
			: typeof value.admin === 'string'
				? value.admin
				: '';
	const action =
		typeof value.action === 'string'
			? value.action
			: typeof value.type === 'string'
				? value.type
				: '';
	if (!actor || !action) return null;

	const timestamp =
		typeof value.timestamp === 'string'
			? value.timestamp
			: typeof value.createdAt === 'string'
				? value.createdAt
				: new Date().toISOString();

	return {
		id: value.id,
		actor,
		action,
		target: typeof value.target === 'string' ? value.target : undefined,
		timestamp,
		before: value.before,
		after: value.after,
	};
}

export function toAuditLogPage(raw: unknown): AuditLogPage {
	if (!raw || typeof raw !== 'object') return { items: [], nextCursor: null };
	const value = raw as Record<string, unknown>;
	const candidates = Array.isArray(value.items)
		? value.items
		: Array.isArray(value.entries)
			? value.entries
			: Array.isArray(value.data)
				? value.data
				: [];
	const items = candidates
		.map(toAuditLogEntry)
		.filter((entry): entry is AuditLogEntry => entry !== null);
	const nextCursor =
		typeof value.nextCursor === 'string'
			? value.nextCursor
			: typeof value.next_cursor === 'string'
				? value.next_cursor
				: null;
	return { items, nextCursor };
}

export function toTimelockActions(raw: unknown): TimelockAction[] {
	const candidates = Array.isArray(raw)
		? raw
		: raw && typeof raw === 'object'
			? ((raw as Record<string, unknown>).actions ??
				(raw as Record<string, unknown>).data)
			: [];
	if (!Array.isArray(candidates)) return [];
	return candidates
		.map(toTimelockAction)
		.filter((action): action is TimelockAction => action !== null);
}

/** Raw server shapes the callers endpoint may return, normalised on read. */
export type OracleCallersResponse =
	OracleCaller[] | string[] | { callers?: OracleCaller[] };

export function toOracleCallers(raw: unknown): OracleCaller[] {
	if (!Array.isArray(raw)) return [];

	return raw.reduce<OracleCaller[]>((callers, item) => {
		if (typeof item === 'string') {
			const address = item.trim();
			if (address) callers.push({ address });
			return callers;
		}

		if (
			item &&
			typeof item === 'object' &&
			'address' in item &&
			typeof (item as OracleCaller).address === 'string' &&
			(item as OracleCaller).address.trim()
		) {
			callers.push({
				address: (item as OracleCaller).address.trim(),
				addedAt: (item as OracleCaller).addedAt,
			});
		}

		return callers;
	}, []);
}
