import makeBlockie from 'ethereum-blockies-base64';
import { Users, ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import type { Course } from '@/services/course.service';

type Props = { creator: Course & { walletAddress?: string } };
import { formatHolderCount } from '@/utils/numberFormat.utils';
import { cn } from '@/lib/utils';
import { creatorCardSubtitleClampClass } from '@/utils/lineClamp.utils';
import { useFormatXlm } from '@/hooks/useFormatXlm';
import FiatValue from '@/components/common/FiatValue';
import { STROOPS_PER_XLM } from '@/constants/stellar';
import { resolveCreatorKeyPriceStroops } from '@/utils/keyPriceDisplay.utils';
import Img from '@/components/common/Img';

export default function TrendingCreatorCard({ creator }: Props) {
	const name = creator.title || 'Unnamed creator';
	const avatar = makeBlockie(creator.walletAddress ?? creator.instructorId ?? creator.id);
	const { format: formatXlm } = useFormatXlm();
	const priceXlm = creator.priceStroops
		? formatXlm(creator.priceStroops)
		: creator.price.toFixed(2);
	const priceStroops = resolveCreatorKeyPriceStroops(creator);

	return (
		<article className="group relative overflow-hidden rounded-2xl border border-black/8 bg-white transition-all duration-300 hover:-translate-y-0.5">
			{/* Avatar */}
			<div className="relative h-48 overflow-hidden bg-gray-50">
				<Img width={320} height={192}
					src={avatar}
					alt={name}
					className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
					style={{ imageRendering: 'pixelated' }}
				/>
			</div>

			{/* Body */}
			<div className="p-5">
				<h3 className="truncate font-jakarta text-base font-semibold text-gray-900">
					{name}
					{/* Deprecation badge (issue #996): a deprecated key must be
					    marked in marketplace listings so buyers see its status
					    before they click through. */}
					{creator.deprecated && (
						<span
							data-testid="deprecation-badge"
							className="ml-2 inline-flex items-center rounded-full border border-amber-500/40 bg-amber-100 px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-amber-700"
						>
							Deprecated
						</span>
					)}
				</h3>

				{creator.description && (
					<p
						className={cn(
							'mt-2 font-jakarta text-xs leading-relaxed text-gray-500',
							creatorCardSubtitleClampClass()
						)}
					>
						{creator.description}
					</p>
				)}

				{/* Stats row */}
				<div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
					<div className="flex flex-col items-start">
						<div className="flex items-center gap-1.5">
							<Img width={14} height={14}
								src="/icons/key.svg"
								alt=""
								className="size-3.5 opacity-40 invert"
							/>
							<span className="font-jakarta text-sm font-semibold text-gray-900">
								{priceXlm} XLM
							</span>
						</div>
						<FiatValue
							xlmAmount={
								priceStroops == null
									? null
									: priceStroops / STROOPS_PER_XLM
							}
							className="text-gray-500"
						/>
					</div>
					{creator.creatorShareSupply !== undefined && (
						<div className="flex items-center gap-1.5 text-gray-400">
							<Users className="size-3.5" />
							<span className="font-mono text-[10px]">
								{formatHolderCount(creator.creatorShareSupply)}
							</span>
						</div>
					)}
				</div>

				{/* CTA */}
				<Link
					to={`/creator/${creator.id}`}
					className="mt-4 flex w-full items-center justify-center gap-2 rounded-sm border border-gray-200 bg-gray-50 py-2.5 font-mono text-[9px] uppercase tracking-wider text-gray-600 transition-all hover:border-gray-900 hover:bg-gray-900 hover:text-white"
				>
					Buy Keys
					<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
				</Link>
			</div>
		</article>
	);
}
