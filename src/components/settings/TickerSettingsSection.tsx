import { Switch } from '@/components/ui/switch';
import { useTickerSettings } from '@/hooks/useTickerSettings';
import { cn } from '@/lib/utils';
import type { TickerSource } from '@/utils/ticker.utils';

export interface TickerSettingsSectionProps {
	className?: string;
}

const SOURCE_OPTIONS: ReadonlyArray<{ value: TickerSource; label: string }> = [
	{ value: 'both', label: 'Watchlist + trending' },
	{ value: 'watchlist', label: 'Watchlist' },
	{ value: 'trending', label: 'Trending' },
];

/** Price ticker preferences (#1483): show or hide it and choose its keys. */
export default function TickerSettingsSection({
	className,
}: TickerSettingsSectionProps) {
	const hidden = useTickerSettings(state => state.hidden);
	const source = useTickerSettings(state => state.source);
	const setHidden = useTickerSettings(state => state.setHidden);
	const setSource = useTickerSettings(state => state.setSource);

	return (
		<section
			className={cn(
				'rounded-xl border border-border p-4 space-y-4',
				className
			)}
			aria-labelledby="ticker-settings-heading"
			data-testid="ticker-settings"
		>
			<div className="flex items-center justify-between gap-4">
				<div>
					<h2
						id="ticker-settings-heading"
						className="text-sm font-medium text-foreground"
					>
						Price ticker
					</h2>
					<p className="mt-0.5 text-xs text-muted-foreground">
						A slim bar with live prices for your watchlist and trending
						keys.
					</p>
				</div>
				<Switch
					checked={!hidden}
					onCheckedChange={checked => setHidden(!checked)}
					aria-labelledby="ticker-settings-heading"
					data-testid="ticker-visible-toggle"
				/>
			</div>

			<div
				role="radiogroup"
				aria-label="Keys shown in the price ticker"
				className="grid grid-cols-3 gap-2"
			>
				{SOURCE_OPTIONS.map(option => {
					const selected = source === option.value;
					return (
						<button
							key={option.value}
							type="button"
							role="radio"
							aria-checked={selected}
							disabled={hidden}
							onClick={() => setSource(option.value)}
							data-testid={`ticker-source-${option.value}`}
							className={cn(
								'rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50',
								selected
									? 'border-foreground bg-accent text-accent-foreground'
									: 'border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground'
							)}
						>
							{option.label}
						</button>
					);
				})}
			</div>
		</section>
	);
}
