import { Link } from 'react-router';
import { AlertTriangle } from 'lucide-react';
import DemoDataBanner from '@/components/common/DemoDataBanner';
import type { DashboardSectionProps } from './types';

type DashboardHeaderProps = Pick<
	DashboardSectionProps,
	'keyId' | 'creator' | 'isKeyCreator'
>;

/** Title, quick links and the deprecation banner (#1611). */
export default function DashboardHeader({
	keyId: id,
	creator,
	isKeyCreator,
}: DashboardHeaderProps) {
	return (
		<>
			<div>
				<h1 className="font-grotesque text-3xl font-black tracking-tight">
					{creator.title} · Creator dashboard
				</h1>
				<p className="mt-2 text-sm text-white/50">
					Manage your key profile and auction configuration.
				</p>

				<DemoDataBanner
					feature={['creator-key-settings', 'performance-bonds']}
					className="mt-4"
				/>

				<div className="mt-4 flex flex-wrap items-center gap-4">
					<Link
						to={`/creator/${id}/bundles`}
						className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline"
						data-testid="creator-dashboard-bundles-link"
					>
						Manage key bundles
					</Link>

					<Link
						to={`/creator/${id}/revenue`}
						className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400 underline-offset-4 hover:text-emerald-300 hover:underline"
						data-testid="creator-dashboard-revenue-link"
					>
						Revenue & withdrawals
					</Link>

					<Link
						to={`/creator/${id}/earnings`}
						className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline"
						data-testid="creator-dashboard-earnings-link"
					>
						Earnings breakdown
					</Link>

					<Link
						to={`/creator/${id}/spotlight`}
						className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-300 underline-offset-4 hover:text-sky-200 hover:underline"
						data-testid="creator-dashboard-spotlight-link"
					>
						Spotlight auction
					</Link>

					<Link
						to={`/creator/${id}/roles`}
						className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline"
						data-testid="creator-dashboard-roles-link"
					>
						Manage ACL roles
					</Link>
					{isKeyCreator && (
						<Link
							to={`/creator/media-kit?key=${encodeURIComponent(id)}`}
							className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline"
							data-testid="creator-dashboard-media-kit-link"
						>
							Media kit
						</Link>
					)}
				</div>
			</div>

			{creator.deprecated && (
				<div
					className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-white"
					data-testid="key-deprecated-banner"
				>
					<div className="flex items-center gap-3">
						<AlertTriangle className="size-6 shrink-0 text-amber-400" />

						<div>
							<h2 className="font-grotesque text-xl font-bold text-amber-300">
								Key deprecated
							</h2>

							<p className="mt-1 text-sm text-white/70">
								This key has been deprecated. All new buys are disabled
								and holders can redeem their keys for escrowed buyback
								value.
							</p>
						</div>
					</div>
				</div>
			)}
		</>
	);
}
