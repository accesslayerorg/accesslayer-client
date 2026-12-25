import { useMemo, useRef, useState } from 'react';
import { Copy, Gift, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { copyTextToClipboard } from '@/utils/clipboard.utils';
import { formatXlmPrice } from '@/utils/numberFormat.utils';
import {
	computeTotalReferralEarnings,
	getReferralTierProgress,
} from '@/utils/referral.utils';
import type { ReferralData } from '@/services/referral.service';
import { referralService } from '@/services/referral.service';

export interface ReferralDashboardProps {
	data: ReferralData;
	isLoading?: boolean;
	onClaim?: (data: ReferralData) => void | Promise<unknown>;
	address?: string;
}

const truncateAddress = (address: string) => {
	if (address.length <= 12) return address;
	return `${address.slice(0, 6)}...${address.slice(-4)}`;
};

const formatDate = (value: string) => {
	const date = new Date(value);
	if (!value || Number.isNaN(date.getTime())) return value || '—';
	return date.toLocaleDateString();
};

export default function ReferralDashboard({
	data,
	isLoading = false,
	onClaim,
	address,
}: ReferralDashboardProps) {
	const [copied, setCopied] = useState(false);
	const [claiming, setClaiming] = useState(false);
	const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const calculatedTotal = useMemo(
		() => computeTotalReferralEarnings(data.trades),
		[data.trades]
	);
	const totalEarned =
		calculatedTotal > 0 ? calculatedTotal : data.totalEarned ?? calculatedTotal;
	const progress = getReferralTierProgress(data.referralCount);
	const progressPercent =
		data.tierProgress != null
			? Math.min(100, Math.max(0, data.tierProgress))
			: progress.percent;
	const referralLink =
		typeof window === 'undefined'
			? `/?ref=${encodeURIComponent(data.referralCode)}`
			: `${window.location.origin}/?ref=${encodeURIComponent(data.referralCode)}`;

	const handleCopy = async () => {
		await copyTextToClipboard(referralLink);
		setCopied(true);
		if (timeoutRef.current) clearTimeout(timeoutRef.current);
		timeoutRef.current = setTimeout(() => {
			setCopied(false);
			timeoutRef.current = null;
		}, 2000);
	};

	const handleClaim = async () => {
		if (claiming) return;
		setClaiming(true);
		try {
			if (onClaim) {
			  await onClaim(data);
			} else if (address) {
			  await referralService.claimReferralRewards(address, data.claimTransaction);
			}
		} finally {
			setClaiming(false);
		}
	};

	if (isLoading) {
		return (
			<section aria-busy="true" data-testid="referral-dashboard-loading">
				<p className="text-sm text-white/60">Loading referral dashboard...</p>
			</section>
		);
	}

	return (
		<div className="space-y-6" data-testid="referral-dashboard">
			<section className="grid gap-4 md:grid-cols-3">
				<div className="rounded-[2rem] border border-emerald-400/20 bg-emerald-400/[0.06] p-6 md:col-span-2">
					<div className="flex items-start justify-between gap-4">
						<div>
							<p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-200/70">
								Total earned
							</p>
							<p className="mt-2 font-grotesque text-3xl font-black text-white">
								{formatXlmPrice(totalEarned)}
							</p>
						</div>
						<Button
							onClick={() => {
								void handleClaim();
							}}
							disabled={data.pendingClaim <= 0 || claiming || !address && !onClaim}
							aria-label="Claim pending referral rewards"
							data-testid="pending-claim-button"
						>
							<Gift className="mr-2 size-4" aria-hidden="true" />
							{claiming ? 'Claiming...' : 'Claim pending'}
						</Button>
					</div>
				</div>

				<div className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6">
					<p className="text-xs font-bold uppercase tracking-[0.18em] text-white/40">
						Pending claim
					</p>
					<p className="mt-2 font-grotesque text-2xl font-black text-white">
						{formatXlmPrice(data.pendingClaim)}
					</p>
				</div>
			</section>

			<section className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
				<div className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6">
					<h2 className="font-grotesque text-lg font-black">Share referral link</h2>
					<div className="mt-4 flex flex-col gap-3 sm:flex-row">
						<input
							readOnly
							value={referralLink}
							aria-label="Referral link"
							className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/80"
						/>
						<Button
							onClick={() => {
								void handleCopy();
							}}
							aria-label={copied ? 'Copied!' : 'Copy referral link'}
							data-testid="copy-referral-link"
						>
							<Copy className="mr-2 size-4" aria-hidden="true" />
							{copied ? 'Copied!' : 'Copy'}
						</Button>
					</div>
				</div>

				<div className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-xs font-bold uppercase tracking-[0.18em] text-white/40">
								Current tier
							</p>
							<p
								className="mt-2 text-lg font-black text-amber-300"
								data-testid="current-tier"
							>
								{data.currentTier}
							</p>
						</div>
						<div className="text-right">
							<p className="text-xs text-white/40">Referrals</p>
							<p className="text-2xl font-black" data-testid="referral-count">
								{data.referralCount}
							</p>
						</div>
					</div>
					<div
						className="mt-5 h-2 overflow-hidden rounded-full bg-white/10"
						role="progressbar"
						aria-label="Referral tier progress"
						aria-valuemin={0}
						aria-valuemax={100}
						aria-valuenow={progressPercent}
						data-testid="tier-progress"
					>
						<div
							className="h-full rounded-full bg-amber-300 transition-[width]"
							style={{ width: `${progressPercent}%` }}
						/>
					</div>
					<p className="mt-2 text-xs text-white/50">
						{data.nextMilestone
							? `${data.referralCount} / ${data.nextMilestone} referrals${data.nextTier ? ` to ${data.nextTier}` : ''}`
							: 'Maximum tier reached'}
					</p>
				</div>
			</section>

			<section className="overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.02]">
				<div className="border-b border-white/10 px-6 py-5">
					<h2 className="font-grotesque text-lg font-black">Earnings breakdown</h2>
				</div>
				<div className="overflow-x-auto">
					<table className="w-full text-left">
						<thead className="text-xs uppercase tracking-wider text-white/40">
							<tr>
								<th className="px-6 py-4">Referred wallet</th>
								<th className="px-6 py-4">Trade date</th>
								<th className="px-6 py-4">Trade fee</th>
								<th className="px-6 py-4">Reward earned</th>
							</tr>
						</thead>
						<tbody>
							{data.trades.length === 0 ? (
								<tr>
									<td colSpan={4} className="px-6 py-10 text-center text-sm text-white/50">
										No referral trades yet
									</td>
								</tr>
							) : (
								data.trades.map((trade, index) => (
									<tr
										key={trade.id ?? `${trade.referredWallet}-${trade.tradeDate}-${index}`}
										className="border-t border-white/[0.07] text-sm"
									>
										<td className="px-6 py-4">
											<span className="inline-flex items-center gap-2">
												<Wallet className="size-4 text-white/40" aria-hidden="true" />
												{truncateAddress(trade.referredWallet)}
											</span>
										</td>
										<td className="px-6 py-4 text-white/70">{formatDate(trade.tradeDate)}</td>
										<td className="px-6 py-4">{formatXlmPrice(trade.tradeFee)}</td>
										<td className="px-6 py-4 font-bold text-emerald-300">
											{formatXlmPrice(trade.rewardEarned)}
										</td>
									</tr>
								))
							)}
						</tbody>
					</table>
				</div>
			</section>
		</div>
	);
}
