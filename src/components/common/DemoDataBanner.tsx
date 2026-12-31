import DemoDataBadge from '@/components/common/DemoDataBadge';
import {
	DEMO_DATA_ACTIONS_DISABLED_COPY,
	DEMO_DATA_DEMO_MODE_COPY,
} from '@/constants/demoData';
import { cn } from '@/lib/utils';
import {
	getSimulatedActionState,
	isDemoModeEnabled,
	type DemoFeatureSelector,
} from '@/utils/demoMode.utils';

export interface DemoDataBannerProps {
	/**
	 * Registry id, or ids, of the stub-backed features on this screen or
	 * dialog (see `src/constants/demoData.ts`).
	 */
	feature: DemoFeatureSelector;
	className?: string;
}

/**
 * Banner for pages and dialogs that still run on stub or simulated data
 * (#1559). Lists what is simulated and whether fund-moving actions are
 * disabled. Renders nothing once every named feature has been removed from the
 * registry.
 */
export default function DemoDataBanner({
	feature,
	className,
}: DemoDataBannerProps) {
	const demoMode = isDemoModeEnabled();
	const { features } = getSimulatedActionState(feature, { demoMode });
	if (features.length === 0) return null;

	const hasFundActions = features.some(entry => entry.movesFunds);

	return (
		<div
			role="note"
			aria-label="Demo data"
			className={cn(
				'rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-left text-sm text-amber-50',
				className
			)}
			data-testid="demo-data-banner"
		>
			<div className="flex flex-wrap items-center gap-2">
				<DemoDataBadge feature={feature} />
				<span className="font-semibold text-amber-100">
					Not connected to the network yet
				</span>
			</div>

			<ul className="mt-2 space-y-1 text-xs leading-relaxed text-amber-50/85">
				{features.map(entry => (
					<li key={entry.id} data-testid={`demo-data-entry-${entry.id}`}>
						<span className="font-semibold text-amber-100">
							{entry.label}.
						</span>{' '}
						{entry.description}
					</li>
				))}
			</ul>

			{hasFundActions && (
				<p
					className="mt-2 text-xs font-medium text-amber-100"
					data-testid="demo-data-banner-actions"
				>
					{demoMode
						? DEMO_DATA_DEMO_MODE_COPY
						: DEMO_DATA_ACTIONS_DISABLED_COPY}
				</p>
			)}
		</div>
	);
}
