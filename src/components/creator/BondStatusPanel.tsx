import { Link } from 'react-router';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import Skeleton from '@/components/ui/skeleton';
import { useBondStatus } from '@/hooks/useBondStatus';
import {
	BOND_SLASH_WARNING_THRESHOLD_PERCENT,
	formatBondAmount,
	formatSlashBps,
	getGovernanceProposalPath,
	summarizeBond,
	type BondStatusResponse,
} from '@/utils/bondStatus.utils';
import { cn } from '@/lib/utils';

const PANEL_CLASS =
	'rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8';

function formatDate(value: string): string {
	const time = Date.parse(value);
	return Number.isFinite(time)
		? new Date(time).toLocaleDateString('en-US', {
				year: 'numeric',
				month: 'short',
				day: 'numeric',
			})
		: value;
}

export interface BondStatusViewProps {
	status: BondStatusResponse;
	className?: string;
}

export function BondStatusView({ status, className }: BondStatusViewProps) {
	const summary = summarizeBond(status);
	const history = [...status.slashHistory].sort(
		(a, b) => Date.parse(b.slashedAt) - Date.parse(a.slashedAt)
	);

	return (
		<section
			className={cn(PANEL_CLASS, className)}
			data-testid="bond-status-panel"
		>
			<div className="mb-6 flex items-center gap-2">
				<ShieldCheck className="size-5 text-amber-400" aria-hidden="true" />
				<h2 className="font-grotesque text-xl font-black tracking-tight">
					Performance Bond
				</h2>
			</div>

			{summary.exceedsWarningThreshold && (
				<div
					role="alert"
					className="mb-5 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
					data-testid="bond-slash-warning"
				>
					<AlertTriangle
						className="mt-0.5 size-4 shrink-0"
						aria-hidden="true"
					/>
					<p>
						More than {BOND_SLASH_WARNING_THRESHOLD_PERCENT}% of the
						deposited bond has been slashed.
					</p>
				</div>
			)}

			<dl className="grid gap-4 sm:grid-cols-3">
				<div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
					<dt className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40">
						Deposited
					</dt>
					<dd
						className="mt-2 text-lg font-bold tabular-nums"
						data-testid="bond-deposited"
					>
						{formatBondAmount(summary.deposited)}
					</dd>
				</div>
				<div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
					<dt className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40">
						Slashed
					</dt>
					<dd
						className="mt-2 text-lg font-bold tabular-nums"
						data-testid="bond-slashed"
					>
						{formatBondAmount(summary.slashed)}
					</dd>
				</div>
				<div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
					<dt className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40">
						Releasable
					</dt>
					<dd
						className="mt-2 text-lg font-bold tabular-nums"
						data-testid="bond-releasable"
					>
						{formatBondAmount(summary.releasable)}
					</dd>
				</div>
			</dl>
			<p className="mt-3 text-xs text-white/50">
				The releasable amount is paid out when the key deprecation is
				finalized.
			</p>

			<h3 className="mt-6 text-sm font-semibold text-white/70">
				Slash history ({history.length})
			</h3>
			{history.length === 0 ? (
				<p className="mt-3 text-sm text-white/50">
					No slashes have been applied to this bond.
				</p>
			) : (
				<div className="mt-3 overflow-x-auto rounded-xl border border-white/10">
					<table className="w-full min-w-[40rem] text-left text-sm">
						<thead className="bg-white/[0.04] text-xs uppercase text-white/50">
							<tr>
								<th className="px-4 py-3">Date</th>
								<th className="px-4 py-3">Slash</th>
								<th className="px-4 py-3">Slashed amount</th>
								<th className="px-4 py-3">Reason</th>
								<th className="px-4 py-3">Governance vote</th>
							</tr>
						</thead>
						<tbody>
							{history.map(record => (
								<tr
									key={record.id}
									className="border-t border-white/10"
									data-testid="bond-slash-row"
								>
									<td className="px-4 py-3 text-white/60">
										{formatDate(record.slashedAt)}
									</td>
									<td className="px-4 py-3 tabular-nums">
										{formatSlashBps(record.slashBps)}
									</td>
									<td className="px-4 py-3 font-semibold tabular-nums">
										{formatBondAmount(record.slashedAmountStroops)}
									</td>
									<td className="px-4 py-3 text-white/70">
										{record.reason}
									</td>
									<td className="px-4 py-3">
										{record.proposalId ? (
											<Link
												to={getGovernanceProposalPath(
													record.proposalId
												)}
												className="text-amber-300 underline hover:text-amber-200"
											>
												Proposal {record.proposalId}
											</Link>
										) : (
											<span className="text-white/40">—</span>
										)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</section>
	);
}

export interface BondStatusPanelProps {
	keyId: string | undefined;
	className?: string;
}

export function BondStatusPanel({ keyId, className }: BondStatusPanelProps) {
	const { data, isLoading, isError, refetch } = useBondStatus(keyId);

	if (isLoading) {
		return (
			<section
				className={cn(PANEL_CLASS, className)}
				aria-busy="true"
				data-testid="bond-status-loading"
			>
				<Skeleton className="mb-4 h-6 w-44" />
				<Skeleton className="h-20 w-full rounded-2xl" />
				<span className="sr-only" role="status">
					Loading bond status
				</span>
			</section>
		);
	}

	if (isError || !data) {
		return (
			<section
				className={cn(PANEL_CLASS, className)}
				data-testid="bond-status-error"
			>
				<h2 className="font-grotesque text-lg font-bold">
					Bond status unavailable
				</h2>
				<p className="mt-1 text-sm text-white/60">
					We couldn&apos;t load the performance bond status.
				</p>
				<button
					type="button"
					onClick={() => void refetch()}
					className="mt-4 rounded-lg border border-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/10"
				>
					Retry
				</button>
			</section>
		);
	}

	return <BondStatusView status={data} className={className} />;
}

export default BondStatusPanel;
