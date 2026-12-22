import { FlaskConical } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
	getActiveDemoFeatures,
	type DemoFeatureSelector,
} from '@/utils/demoMode.utils';

export interface DemoDataBadgeProps {
	/**
	 * Registry id, or ids, of the stub-backed features shown where the badge
	 * sits (see `src/constants/demoData.ts`).
	 */
	feature: DemoFeatureSelector;
	className?: string;
}

/**
 * "Demo data" pill for screens and dialogs that still run on stub or
 * simulated data (#1559). Renders nothing once every named feature has been
 * removed from the registry, so connecting a feature needs no change here.
 */
export default function DemoDataBadge({
	feature,
	className,
}: DemoDataBadgeProps) {
	const features = getActiveDemoFeatures(feature);
	if (features.length === 0) return null;

	const details = features
		.map(entry => `${entry.label}: ${entry.description}`)
		.join(' ');

	return (
		<span
			className={cn(
				'inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500 bg-amber-400 px-2 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide text-amber-950',
				className
			)}
			title={details}
			data-testid="demo-data-badge"
			data-demo-features={features.map(entry => entry.id).join(' ')}
		>
			<FlaskConical className="size-3" aria-hidden="true" />
			<span>Demo data</span>
			<span className="sr-only">. {details}</span>
		</span>
	);
}
