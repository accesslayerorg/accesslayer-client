import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useContentGateAccess } from '@/hooks/useContentGate';
import type { ContentGateConfig } from '@/types/contentGate';
import {
	getContentGateCtaLabel,
	getContentGateRequirementLabel,
	isContentGateConfigured,
} from '@/utils/contentGate.utils';

export interface GatedContentSectionProps {
	/** Key/creator whose gated content is being viewed. */
	creatorId: string;
	/** The key's configured content gate. */
	gateConfig: ContentGateConfig;
	/** Currently connected wallet, if any. */
	walletAddress?: string | null;
	/** Keys the wallet holds for this creator, used as a fallback. */
	holdingsCount?: number;
	/** Opens the buy flow for holder/threshold gates. */
	onBuyClick?: () => void;
	/** Opens the subscribe flow for subscriber gates. */
	onSubscribeClick?: () => void;
	/** Cards shown when the wallet has access. */
	children?: ReactNode;
}

const DEFAULT_GATED_CONTENT = [
	{
		title: 'Holder-only updates',
		description:
			'Behind-the-scenes notes and early looks at what this creator is building next.',
	},
	{
		title: 'Premium drops',
		description:
			'Exclusive videos, essays and resources reserved for key holders.',
	},
	{
		title: 'Creator perks',
		description:
			'Access to holder perks, community spaces and future rewards.',
	},
];

function requirementDescription(config: ContentGateConfig): string {
	if (config.gateType === 'threshold') {
		const amount = config.thresholdAmount ?? 1;
		return `Hold at least ${amount} token${amount === 1 ? '' : 's'} for this creator to unlock the content.`;
	}
	if (config.gateType === 'subscriber') {
		return 'An active subscription is required to view this content.';
	}
	return 'Hold at least one key for this creator to unlock the content.';
}

/**
 * Gated content section for the key detail page (#1207).
 *
 * The section renders below announcements and only when the key has a
 * configured gate. Access is decided by the on-chain `check_access` read for
 * the connected wallet; when that read is unavailable, holder and threshold
 * gates fall back to the wallet's local holdings. No gate means no section.
 */
export default function GatedContentSection({
	creatorId,
	gateConfig,
	walletAddress,
	holdingsCount = 0,
	onBuyClick,
	onSubscribeClick,
	children,
}: GatedContentSectionProps) {
	const isConfigured = isContentGateConfigured(gateConfig);
	const access = useContentGateAccess(creatorId, walletAddress, isConfigured);

	if (!isConfigured) {
		return null;
	}

	const requirementLabel = getContentGateRequirementLabel(gateConfig);
	const ctaLabel = getContentGateCtaLabel(gateConfig);
	const handleCtaClick =
		gateConfig.gateType === 'subscriber'
			? (onSubscribeClick ?? onBuyClick)
			: (onBuyClick ?? onSubscribeClick);

	const holdingsEligible =
		gateConfig.gateType === 'holder'
			? holdingsCount >= 1
			: gateConfig.gateType === 'threshold'
				? holdingsCount >= (gateConfig.thresholdAmount ?? 1)
				: false;

	const hasAccess = access.data?.allowed ?? holdingsEligible;
	const isChecking = Boolean(walletAddress) && access.isLoading;

	return (
		<section
			data-testid="gated-content-section"
			data-gate-type={gateConfig.gateType}
			className="mt-8 rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8"
		>
			<h2 className="mb-6 font-grotesque text-xl font-black tracking-tight text-white">
				Gated Content
			</h2>

			{!walletAddress ? (
				<div
					data-testid="gated-content-locked"
					className="rounded-2xl border border-white/10 bg-[#06111f] p-8 text-center"
				>
					<h3 className="mb-2 text-xl font-bold text-white">
						Wallet Not Connected
					</h3>
					<p className="text-white/70">
						Connect your wallet to check whether you can view this
						creator&apos;s gated content.
					</p>
				</div>
			) : isChecking ? (
				<div
					data-testid="gated-content-checking"
					role="status"
					aria-live="polite"
					className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-white/50 animate-pulse"
				>
					Checking access...
				</div>
			) : hasAccess ? (
				<div data-testid="gated-content-unlocked" className="space-y-4">
					<div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-5 py-3">
						<span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
							<svg
								className="h-5 w-5"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								aria-hidden="true"
							>
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									strokeWidth={2}
									d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
								/>
							</svg>
						</span>
						<p className="font-bold text-emerald-400">Access unlocked</p>
					</div>

					{children ?? (
						<div className="grid gap-4 md:grid-cols-3">
							{DEFAULT_GATED_CONTENT.map(card => (
								<article
									key={card.title}
									data-testid="gated-content-card"
									className="rounded-xl border border-white/10 bg-white/[0.03] p-5"
								>
									<h3 className="mb-2 font-semibold text-white">
										{card.title}
									</h3>
									<p className="text-sm text-white/70">
										{card.description}
									</p>
								</article>
							))}
						</div>
					)}
				</div>
			) : (
				<div
					data-testid="gated-content-locked"
					className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-8 text-center"
				>
					<div className="mb-4 text-rose-400">
						<Lock className="mx-auto h-12 w-12" aria-hidden="true" />
					</div>
					<h3 className="mb-2 text-xl font-bold text-white">
						Content Locked
					</h3>
					<p
						data-testid="gated-content-requirement"
						className="mb-2 text-sm font-semibold uppercase tracking-wider text-rose-300"
					>
						{requirementLabel}
					</p>
					<p className="mb-6 text-white/70">
						{requirementDescription(gateConfig)}
					</p>
					{handleCtaClick && (
						<Button
							type="button"
							variant="default"
							className="font-bold"
							data-testid="gated-content-cta"
							onClick={handleCtaClick}
						>
							{ctaLabel}
						</Button>
					)}
				</div>
			)}
		</section>
	);
}
