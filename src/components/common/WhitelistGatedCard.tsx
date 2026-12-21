import React from 'react';
import { CheckCircle2, Clock, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { truncateAddress } from '@/utils/whitelist.utils';

interface WhitelistGatedCardProps {
	walletAddress?: string | null;
	isPending?: boolean;
	onApply: () => void;
	className?: string;
}

/**
 * Replaces the invest panel for non-whitelisted wallets when whitelist mode is
 * enabled on a key (#1591).
 */
export const WhitelistGatedCard: React.FC<WhitelistGatedCardProps> = ({
	walletAddress,
	isPending = false,
	onApply,
	className,
}) => {
	return (
		<div
			data-testid="whitelist-gated-card"
			className={
				className ??
				'rounded-2xl border border-amber-400/30 bg-amber-400/5 p-5'
			}
		>
			<div className="flex items-start gap-3">
				<div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
					<Lock className="size-5" aria-hidden="true" />
				</div>
				<div className="min-w-0 flex-1">
					<h2 className="font-grotesque text-lg font-bold text-white">
						Whitelist Gated
					</h2>
					<p className="mt-1 text-sm text-white/70">
						Early access for this key is restricted to approved
						whitelisted wallets. Apply for access to request
						inclusion.
					</p>
					{walletAddress && (
						<p className="mt-3 font-mono text-xs text-white/50">
							Your wallet: {truncateAddress(walletAddress)}
						</p>
					)}

					{isPending ? (
						<div
							role="status"
							data-testid="whitelist-pending-status"
							className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-sm text-sky-200"
						>
							<Clock className="size-4 shrink-0" aria-hidden="true" />
							<span>
								Application pending. The creator will review your
								request.
							</span>
						</div>
					) : (
						<div className="mt-4 flex flex-wrap items-center gap-3">
							<Button
								type="button"
								onClick={onApply}
								data-testid="apply-for-access-button"
								className="min-h-11 rounded-xl bg-amber-400 font-bold text-slate-950 hover:bg-amber-300 sm:h-10 sm:min-h-0"
							>
								<CheckCircle2 className="size-4" aria-hidden="true" />
								Apply for Access
							</Button>
							{!walletAddress && (
								<span className="text-xs text-white/55">
									Connect your wallet to apply.
								</span>
							)}
						</div>
					)}
				</div>
			</div>
		</div>
	);
};

export default WhitelistGatedCard;
