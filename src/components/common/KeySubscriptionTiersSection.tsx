import { useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { useKeyTierSubscription } from '@/hooks/useKeyTierSubscription';
import type {
	KeySubscriptionTier,
	KeyTierSubscriptionStatus,
} from '@/types/keyTierSubscription';
import { formatNumber } from '@/utils/numberFormat.utils';
import {
	isValidSubscriptionTier,
	isWithinSubscriptionRenewalWindow,
} from '@/utils/keyTierSubscription.utils';

interface KeySubscriptionTiersSectionProps {
	keyId: string;
	tiers: KeySubscriptionTier[];
	walletAddress?: string | null;
}

function formatExpiry(expiresAt: string): string {
	return new Date(expiresAt).toLocaleDateString(undefined, {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
	});
}

function formatTierFee(feeXlm: number): string {
	return formatNumber(feeXlm, { maximumFractionDigits: 7 });
}

export default function KeySubscriptionTiersSection({
	keyId,
	tiers,
	walletAddress,
}: KeySubscriptionTiersSectionProps) {
	const {
		data: status,
		isLoading,
		isError,
	} = useKeyTierSubscription(keyId, walletAddress);
	const [selectedTier, setSelectedTier] = useState<KeySubscriptionTier | null>(
		null
	);
	const [isRenewal, setIsRenewal] = useState(false);
	const configuredTiers = tiers.filter(isValidSubscriptionTier);

	const openConfirmation = (tier: KeySubscriptionTier, renewal: boolean) => {
		setSelectedTier(tier);
		setIsRenewal(renewal);
	};

	const activeTier = getActiveTier(configuredTiers, status);
	const canCheckStatus = Boolean(walletAddress);

	return (
		<section
			className="mt-8 rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8"
			data-testid="key-subscription-tiers"
		>
			<h2 className="mb-2 font-grotesque text-xl font-black tracking-tight text-white">
				Subscriptions
			</h2>
			<p className="mb-6 text-sm text-white/55">
				Choose a subscription tier to access this key&apos;s benefits.
			</p>

			{configuredTiers.length === 0 ? (
				<p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-white/55">
					No subscription tiers are configured for this key.
				</p>
			) : (
				<>
					{!canCheckStatus && (
						<p className="mb-4 text-sm text-white/55" role="status">
							Connect your wallet to check subscription access and
							subscribe.
						</p>
					)}
					{isLoading && canCheckStatus && (
						<p className="mb-4 text-sm text-white/55" role="status">
							Checking subscription status…
						</p>
					)}
					{isError && (
						<p className="mb-4 text-sm text-rose-300" role="alert">
							Subscription status could not be loaded. Try refreshing
							before subscribing.
						</p>
					)}

					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{configuredTiers.map(tier => {
							const isActiveTier = activeTier?.id === tier.id;
							const canRenew =
								isActiveTier &&
								Boolean(
									status?.expiresAt &&
									isWithinSubscriptionRenewalWindow(status.expiresAt)
								);
							const actionUnavailable = isLoading || isError;

							return (
								<article
									key={tier.id}
									className="flex flex-col rounded-xl border border-white/10 bg-white/[0.03] p-5"
									data-testid={`subscription-tier-${tier.id}`}
								>
									<div className="flex items-start justify-between gap-3">
										<h3 className="font-semibold text-white">
											{tier.label}
										</h3>
										{isActiveTier && status?.expiresAt && (
											<span
												className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-xs font-medium text-emerald-300"
												data-testid={`subscription-active-${tier.id}`}
											>
												<CheckCircle2
													className="size-3.5"
													aria-hidden="true"
												/>
												Active · expires{' '}
												{formatExpiry(status.expiresAt)}
											</span>
										)}
									</div>
									<p className="mt-4 text-2xl font-bold text-white">
										{formatTierFee(tier.feeXlm)}{' '}
										<span className="text-sm font-medium text-white/60">
											XLM
										</span>
									</p>
									<p className="mt-1 text-sm text-white/55">
										{tier.periodDays} day
										{tier.periodDays === 1 ? '' : 's'}
									</p>

									{isActiveTier && !canRenew ? (
										<p className="mt-5 text-sm text-emerald-300">
											Subscription active
										</p>
									) : (
										<Button
											type="button"
											className="mt-5 w-full"
											disabled={!canCheckStatus || actionUnavailable}
											onClick={() =>
												openConfirmation(tier, canRenew)
											}
										>
											{canRenew ? 'Renew' : 'Subscribe'}
										</Button>
									)}
								</article>
							);
						})}
					</div>
				</>
			)}

			<Dialog
				open={selectedTier !== null}
				onOpenChange={open => {
					if (!open) setSelectedTier(null);
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{isRenewal ? 'Renew subscription' : 'Confirm subscription'}
						</DialogTitle>
						<DialogDescription>
							{selectedTier?.label} tier
						</DialogDescription>
					</DialogHeader>
					{selectedTier && (
						<div className="space-y-3 text-sm">
							<p className="flex items-center justify-between gap-4">
								<span className="text-white/60">Fee</span>
								<strong className="text-white">
									{formatTierFee(selectedTier.feeXlm)} XLM
								</strong>
							</p>
							<p className="flex items-center justify-between gap-4">
								<span className="text-white/60">Access period</span>
								<strong className="text-white">
									{selectedTier.periodDays} day
									{selectedTier.periodDays === 1 ? '' : 's'}
								</strong>
							</p>
							<p className="flex items-start gap-2 text-white/60">
								<Clock
									className="mt-0.5 size-4 shrink-0"
									aria-hidden="true"
								/>
								Renewal is not automatic. Renew before expiry to
								maintain access.
							</p>
							<p
								className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-amber-200"
								role="status"
							>
								Subscription transactions are not connected in this
								client yet. No payment will be submitted.
							</p>
						</div>
					)}
					<DialogFooter>
						<Button type="button" disabled>
							{isRenewal
								? 'Confirm renewal unavailable'
								: 'Confirm unavailable'}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</section>
	);
}

function getActiveTier(
	tiers: KeySubscriptionTier[],
	status?: KeyTierSubscriptionStatus
): KeySubscriptionTier | undefined {
	if (!status?.active || !status.tierId || !status.expiresAt) return undefined;
	if (Date.parse(status.expiresAt) <= Date.now()) return undefined;
	return tiers.find(tier => tier.id === status.tierId);
}
