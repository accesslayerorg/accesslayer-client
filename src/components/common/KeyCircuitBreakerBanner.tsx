import { useState } from 'react';
import { AlertOctagon, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { useStellarWallet } from '@/hooks/useStellarWallet';
import type { KeyCircuitBreakerStatus } from '@/services/course.service';
import showToast from '@/utils/toast.util';

/**
 * Circuit breaker triggered banner + admin reset panel (#1645).
 *
 * Replaces the trade panel on the key profile while the breaker is tripped.
 * Shows when it triggered, the observed velocity and the threshold. Wallets
 * with the admin role additionally see a reset panel: sign the reset message,
 * confirm in a modal, then submit. The banner disappears when the status
 * endpoint reports `active` again.
 */

export interface KeyCircuitBreakerBannerProps {
	status: KeyCircuitBreakerStatus;
	isAdmin: boolean;
	onReset: (input: {
		signature: string;
		signer: string;
		message: string;
	}) => Promise<unknown>;
	className?: string;
}

/** Fallback message when the API does not supply one to sign. */
function defaultResetMessage(triggeredAt?: string | null): string {
	return `Reset circuit breaker${triggeredAt ? ` triggered at ${triggeredAt}` : ''}`;
}

function formatPct(value: number | null | undefined): string {
	return typeof value === 'number' && Number.isFinite(value)
		? `${value}%`
		: 'Unavailable';
}

function formatTime(iso: string | null | undefined): string {
	if (!iso) return 'Unknown';
	const ms = Date.parse(iso);
	return Number.isNaN(ms) ? iso : new Date(ms).toLocaleString();
}

export default function KeyCircuitBreakerBanner({
	status,
	isAdmin,
	onReset,
	className,
}: KeyCircuitBreakerBannerProps) {
	const { address, activeSigner } = useStellarWallet();
	const [signature, setSignature] = useState<string | null>(null);
	const [isSigning, setIsSigning] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [confirmOpen, setConfirmOpen] = useState(false);

	const message =
		status.resetMessage?.trim() || defaultResetMessage(status.triggeredAt);

	const handleSign = async () => {
		setIsSigning(true);
		try {
			if (!activeSigner?.signMessage) {
				throw new Error('The connected wallet cannot sign this message.');
			}
			setSignature(await activeSigner.signMessage(message));
		} catch (error) {
			showToast.error(
				error instanceof Error
					? error.message
					: 'The wallet signature was not completed.'
			);
		} finally {
			setIsSigning(false);
		}
	};

	const handleConfirm = async () => {
		if (!signature || !address) return;
		setIsSubmitting(true);
		try {
			await onReset({ signature, signer: address, message });
			showToast.success('Circuit breaker reset submitted');
			setConfirmOpen(false);
			setSignature(null);
		} catch (error) {
			showToast.error(
				error instanceof Error
					? error.message
					: 'The circuit breaker could not be reset.'
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<div className={className} data-testid="circuit-breaker-banner-section">
			<div
				role="alert"
				data-testid="circuit-breaker-triggered-banner"
				className="flex items-start gap-3 rounded-xl border border-rose-500/50 bg-rose-500/15 px-4 py-3.5"
			>
				<AlertOctagon
					className="mt-0.5 size-5 shrink-0 text-rose-400"
					aria-hidden="true"
				/>
				<div className="min-w-0 flex-1">
					<p className="font-grotesque text-sm font-bold uppercase tracking-wide text-rose-300">
						Circuit breaker triggered
					</p>
					<p className="mt-1 text-sm text-white/80">
						Trading on this key is paused because price velocity exceeded the
						configured threshold.
					</p>
					<dl className="mt-2 grid gap-x-6 gap-y-1 text-sm text-white/75 sm:grid-cols-3">
						<div>
							<dt className="text-xs uppercase tracking-wider text-white/50">
								Triggered at
							</dt>
							<dd data-testid="circuit-breaker-triggered-at">
								{status.triggeredAt ? (
									<time dateTime={status.triggeredAt}>
										{formatTime(status.triggeredAt)}
									</time>
								) : (
									'Unknown'
								)}
							</dd>
						</div>
						<div>
							<dt className="text-xs uppercase tracking-wider text-white/50">
								Velocity
							</dt>
							<dd data-testid="circuit-breaker-velocity-pct">
								{formatPct(status.velocityPct)}
							</dd>
						</div>
						<div>
							<dt className="text-xs uppercase tracking-wider text-white/50">
								Threshold
							</dt>
							<dd data-testid="circuit-breaker-threshold-pct">
								{formatPct(status.thresholdPct)}
							</dd>
						</div>
					</dl>
				</div>
			</div>

			{isAdmin && (
				<section
					data-testid="circuit-breaker-reset-panel"
					className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4"
				>
					<p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-300">
						<ShieldCheck className="size-4" aria-hidden="true" />
						Admin reset
					</p>
					<p className="mt-1 text-sm text-white/70">
						Sign the reset message with your admin wallet, then submit it to
						resume trading.
					</p>
					<p
						className="mt-2 break-all rounded-lg bg-black/30 p-2 font-mono text-xs text-white/70"
						data-testid="circuit-breaker-reset-message"
					>
						{message}
					</p>
					<div className="mt-3 flex flex-wrap gap-2">
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={() => void handleSign()}
							disabled={isSigning || !activeSigner}
							data-testid="circuit-breaker-sign-button"
						>
							{isSigning
								? 'Waiting for wallet…'
								: signature
									? 'Message signed'
									: 'Sign reset message'}
						</Button>
						<Button
							type="button"
							size="sm"
							onClick={() => setConfirmOpen(true)}
							disabled={!signature}
							data-testid="circuit-breaker-submit-button"
						>
							Submit reset
						</Button>
					</div>
				</section>
			)}

			<Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
				<DialogContent data-testid="circuit-breaker-confirm-modal">
					<DialogHeader>
						<DialogTitle>Reset circuit breaker?</DialogTitle>
						<DialogDescription>
							This resumes trading on this key immediately. Only reset once the
							cause of the velocity spike has been reviewed.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setConfirmOpen(false)}
							disabled={isSubmitting}
						>
							Cancel
						</Button>
						<Button
							type="button"
							onClick={() => void handleConfirm()}
							disabled={isSubmitting}
							data-testid="circuit-breaker-confirm-button"
						>
							{isSubmitting ? 'Submitting…' : 'Confirm reset'}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
