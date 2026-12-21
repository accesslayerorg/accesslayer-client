import { useEffect, useState, type FormEvent } from 'react';
import { Check, Clock, Copy, History, Lock, ShieldCheck } from 'lucide-react';
import { AsyncButton } from '@/components/ui/async-button';
import Skeleton from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { shortenAddress } from '@/lib/web3/format';
import {
	IMPLEMENTATION_ADDRESS_ERROR_MESSAGES,
	getUpgradeTimelockRemainingMs,
	isUpgradeTimelockElapsed,
	sortUpgradeHistoryNewestFirst,
	validateImplementationAddress,
} from '@/utils/keyUpgradeProxy.utils';
import { formatCountdownTime } from '@/utils/lockupCountdown.utils';
import type { KeyUpgradeProxyState } from '@/types/keyUpgradeProxy';

/** Countdown refresh rate; the label resolves to the second. */
const COUNTDOWN_TICK_MS = 1_000;
const COPIED_RESET_MS = 2_000;

export interface KeyUpgradeProxyPanelProps {
	state: KeyUpgradeProxyState | undefined;
	isLoading?: boolean;
	isError?: boolean;
	isProposing?: boolean;
	isCancelling?: boolean;
	isExecuting?: boolean;
	/** Submits `propose_upgrade` with the new implementation address. */
	onPropose: (newImplementation: string) => void;
	/** Submits `cancel_upgrade` for the pending upgrade. */
	onCancel: () => void;
	/** Submits `execute_upgrade` once the timelock has elapsed. */
	onExecute: () => void;
	className?: string;
}

function formatDateTime(iso: string | null | undefined): string {
	if (!iso) return 'Unknown time';
	const time = Date.parse(iso);
	if (Number.isNaN(time)) return 'Unknown time';
	return new Date(time).toLocaleString(undefined, {
		dateStyle: 'medium',
		timeStyle: 'short',
	});
}

function AddressWithCopy({
	address,
	testId,
}: {
	address: string;
	testId: string;
}) {
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return undefined;
		const id = window.setTimeout(() => setCopied(false), COPIED_RESET_MS);
		return () => window.clearTimeout(id);
	}, [copied]);

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(address);
			setCopied(true);
		} catch {
			setCopied(false);
		}
	};

	return (
		<span className="inline-flex items-center gap-2">
			<span
				className="font-mono text-sm text-white/85"
				title={address}
				data-testid={testId}
			>
				{shortenAddress(address)}
			</span>
			<button
				type="button"
				onClick={() => void handleCopy()}
				className="rounded-md p-1 text-white/45 transition-colors hover:bg-white/10 hover:text-white"
				aria-label={copied ? 'Address copied' : `Copy address ${address}`}
				data-testid={`${testId}-copy`}
			>
				{copied ? (
					<Check className="size-3.5 text-emerald-300" aria-hidden="true" />
				) : (
					<Copy className="size-3.5" aria-hidden="true" />
				)}
			</button>
		</span>
	);
}

/**
 * Upgrade-proxy controls for the key creator (#1654): the current
 * implementation, the pending upgrade with its timelock countdown, the
 * propose form, and the history of past switches.
 */
export default function KeyUpgradeProxyPanel({
	state,
	isLoading = false,
	isError = false,
	isProposing = false,
	isCancelling = false,
	isExecuting = false,
	onPropose,
	onCancel,
	onExecute,
	className,
}: KeyUpgradeProxyPanelProps) {
	const [now, setNow] = useState(() => Date.now());
	const [proposal, setProposal] = useState('');
	const [proposalError, setProposalError] = useState<string | null>(null);

	const pending = state?.pendingUpgrade ?? null;
	const remainingMs = getUpgradeTimelockRemainingMs(pending, now);
	const timelockElapsed = isUpgradeTimelockElapsed(pending, now);
	const countingDown = Boolean(pending) && !timelockElapsed;

	useEffect(() => {
		if (!countingDown) return undefined;
		const id = window.setInterval(() => setNow(Date.now()), COUNTDOWN_TICK_MS);
		return () => window.clearInterval(id);
	}, [countingDown]);

	if (isLoading) {
		return (
			<div
				className={cn('space-y-3', className)}
				role="status"
				aria-label="Loading upgrade proxy"
			>
				<Skeleton className="h-16 w-full rounded-2xl" />
				<Skeleton className="h-32 w-full rounded-2xl" />
			</div>
		);
	}

	if (isError || !state) {
		return (
			<div
				className={cn(
					'rounded-2xl border border-rose-300/20 bg-rose-300/5 p-5 text-sm text-rose-100',
					className
				)}
				role="alert"
			>
				Upgrade proxy details could not be loaded.
			</div>
		);
	}

	if (!state.isProxy) {
		return (
			<p
				className={cn('text-sm text-white/45', className)}
				data-testid="key-upgrade-proxy-not-proxy"
			>
				This key is not deployed behind the upgrade proxy.
			</p>
		);
	}

	const history = sortUpgradeHistoryNewestFirst(state.history);
	const busy = isProposing || isCancelling || isExecuting;

	const handlePropose = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const error = validateImplementationAddress(
			proposal,
			state.currentImplementation
		);
		if (error) {
			setProposalError(IMPLEMENTATION_ADDRESS_ERROR_MESSAGES[error]);
			return;
		}
		setProposalError(null);
		onPropose(proposal.trim());
		setProposal('');
	};

	return (
		<div className={cn('space-y-6', className)} data-testid="key-upgrade-proxy-panel">
			<section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
				<p className="text-xs uppercase tracking-[0.16em] text-white/40">
					Current implementation
				</p>
				<div className="mt-2">
					{state.currentImplementation ? (
						<AddressWithCopy
							address={state.currentImplementation}
							testId="key-upgrade-proxy-current"
						/>
					) : (
						<span className="text-sm text-white/40">Not configured</span>
					)}
				</div>
			</section>

			{pending ? (
				<section
					className="rounded-2xl border border-amber-300/20 bg-amber-300/5 p-4"
					data-testid="key-upgrade-proxy-pending"
					aria-label="Pending upgrade"
				>
					<div className="flex items-center gap-2 text-amber-200">
						<Lock className="size-4" aria-hidden="true" />
						<h4 className="text-sm font-bold">Pending upgrade</h4>
					</div>
					<dl className="mt-3 space-y-2 text-sm">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<dt className="text-white/50">Proposed implementation</dt>
							<dd>
								<AddressWithCopy
									address={pending.proposedImplementation}
									testId="key-upgrade-proxy-proposed"
								/>
							</dd>
						</div>
						<div className="flex flex-wrap items-center justify-between gap-2">
							<dt className="text-white/50">Timelock expires</dt>
							<dd className="text-white/80">
								{formatDateTime(pending.timelockExpiry)}
							</dd>
						</div>
						<div className="flex flex-wrap items-center justify-between gap-2">
							<dt className="inline-flex items-center gap-1.5 text-white/50">
								<Clock className="size-3.5" aria-hidden="true" />
								Time remaining
							</dt>
							<dd
								className="font-mono font-bold text-white"
								role="timer"
								aria-live="polite"
								data-testid="key-upgrade-proxy-countdown"
							>
								{timelockElapsed
									? 'Ready to execute'
									: Number.isFinite(remainingMs)
										? formatCountdownTime(Math.ceil(remainingMs / 1000))
										: 'Unknown'}
							</dd>
						</div>
					</dl>
					<div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
						<AsyncButton
							type="button"
							variant="outline"
							onClick={onCancel}
							isPending={isCancelling}
							pendingText="Cancelling…"
							disabled={busy}
							className="rounded-xl"
							data-testid="key-upgrade-proxy-cancel"
						>
							Cancel upgrade
						</AsyncButton>
						<AsyncButton
							type="button"
							onClick={onExecute}
							isPending={isExecuting}
							pendingText="Executing…"
							disabled={!timelockElapsed || busy}
							title={
								timelockElapsed
									? undefined
									: 'Available once the timelock expires'
							}
							className="rounded-xl font-bold"
							data-testid="key-upgrade-proxy-execute"
						>
							<ShieldCheck aria-hidden="true" />
							Execute upgrade
						</AsyncButton>
					</div>
				</section>
			) : (
				<form
					onSubmit={handlePropose}
					className="rounded-2xl border border-white/10 bg-white/[0.02] p-4"
					data-testid="key-upgrade-proxy-propose-form"
					noValidate
				>
					<label
						htmlFor="key-upgrade-proxy-new-implementation"
						className="text-sm font-bold text-white"
					>
						Propose upgrade
					</label>
					<p className="mt-1 text-xs text-white/45">
						Your wallet signs the proposal. It can be executed once the
						timelock expires, or cancelled before then.
					</p>
					<div className="mt-3 flex flex-col gap-2 sm:flex-row">
						<input
							id="key-upgrade-proxy-new-implementation"
							type="text"
							value={proposal}
							onChange={event => {
								setProposal(event.target.value);
								setProposalError(null);
							}}
							placeholder="C… new implementation contract"
							autoComplete="off"
							spellCheck={false}
							aria-invalid={proposalError ? 'true' : 'false'}
							aria-describedby={
								proposalError ? 'key-upgrade-proxy-propose-error' : undefined
							}
							className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-mono text-sm text-white placeholder:text-white/30 focus:border-amber-300/40 focus:outline-none"
							data-testid="key-upgrade-proxy-input"
						/>
						<AsyncButton
							type="submit"
							isPending={isProposing}
							pendingText="Proposing…"
							disabled={busy}
							className="rounded-xl font-bold"
							data-testid="key-upgrade-proxy-propose"
						>
							Propose
						</AsyncButton>
					</div>
					{proposalError && (
						<p
							id="key-upgrade-proxy-propose-error"
							className="mt-2 text-xs text-rose-300"
							role="alert"
						>
							{proposalError}
						</p>
					)}
				</form>
			)}

			<section aria-label="Upgrade history">
				<div className="mb-3 flex items-center gap-2">
					<History className="size-4 text-white/40" aria-hidden="true" />
					<h4 className="text-sm font-bold text-white">Upgrade history</h4>
				</div>
				{history.length === 0 ? (
					<p
						className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-white/35"
						data-testid="key-upgrade-proxy-history-empty"
					>
						No upgrades executed yet.
					</p>
				) : (
					<ol
						className="divide-y divide-white/10 rounded-2xl border border-white/10"
						data-testid="key-upgrade-proxy-history"
					>
						{history.map(entry => (
							<li
								key={entry.id}
								className="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between"
								data-testid={`key-upgrade-proxy-history-${entry.id}`}
							>
								<span className="font-mono text-xs text-white/70">
									<span title={entry.fromImplementation}>
										{shortenAddress(entry.fromImplementation)}
									</span>
									<span aria-hidden="true" className="mx-1.5 text-white/35">
										→
									</span>
									<span title={entry.toImplementation}>
										{shortenAddress(entry.toImplementation)}
									</span>
								</span>
								<time
									className="text-xs text-white/45"
									dateTime={entry.executedAt}
								>
									{formatDateTime(entry.executedAt)}
								</time>
							</li>
						))}
					</ol>
				)}
			</section>

			{busy && <span className="sr-only" role="status">Submitting transaction</span>}
		</div>
	);
}
