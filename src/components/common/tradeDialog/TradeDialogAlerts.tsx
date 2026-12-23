import { ShieldAlert, Snowflake } from 'lucide-react';
import type { KeyFreezeStatus } from '@/hooks/useKeyFreeze';
import { formatDisplayKeyPrice } from '@/utils/keyPriceDisplay.utils';
import type { TradeSide } from './tradeDialog.types';

export interface TradeDialogAlertsProps {
	side: TradeSide;
	keyFreeze: KeyFreezeStatus | null;
	isFloorActive: boolean;
	priceFloorStroops: number | null;
	isPaused: boolean;
}

/** Freeze (#1121), price floor (#1152) and contract pause (#953) alerts. */
export default function TradeDialogAlerts({
	side,
	keyFreeze,
	isFloorActive,
	priceFloorStroops,
	isPaused,
}: TradeDialogAlertsProps) {
	return (
		<>
			{/* Key frozen alert (#1121) */}
			{keyFreeze && (
				<div
					role="alert"
					data-testid="trade-dialog-freeze-alert"
					className="flex items-start gap-2.5 rounded-xl border border-orange-500/30 bg-orange-500/10 p-3 text-xs text-orange-200"
				>
					<Snowflake
						className="mt-0.5 size-4 shrink-0 text-orange-400"
						aria-hidden="true"
					/>
					<div>
						<p className="font-semibold text-orange-300">
							Trading frozen — this key is frozen
						</p>
						<p
							className="mt-0.5 text-orange-200/80"
							data-testid="trade-dialog-freeze-reason"
						>
							{keyFreeze.reason}{' '}
							{keyFreeze.expiresAt
								? `Freeze lifts on ${new Date(
										keyFreeze.expiresAtMs ?? keyFreeze.expiresAt
									).toLocaleString()}.`
								: 'The freeze is indefinite.'}
						</p>
					</div>
				</div>
			)}

			{/* Price floor active alert (#1152) */}
			{side === 'sell' && isFloorActive && (
				<div
					role="alert"
					data-testid="trade-dialog-price-floor-alert"
					className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
				>
					<ShieldAlert
						className="mt-0.5 size-4 shrink-0 text-rose-400"
						aria-hidden="true"
					/>
					<div>
						<p className="font-semibold text-rose-300">
							Price Floor Active
						</p>
						<p
							className="mt-0.5 text-rose-200/80"
							data-testid="trade-dialog-price-floor-reason"
						>
							PriceFloorActive: Selling is disabled because current price
							is at or below the configured floor price
							{priceFloorStroops != null
								? ` (${formatDisplayKeyPrice(priceFloorStroops)})`
								: ''}
							.
						</p>
					</div>
				</div>
			)}

			{/* Contract paused alert (#953) */}
			{isPaused && (
				<div
					role="alert"
					data-testid="trade-dialog-paused-alert"
					className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
				>
					<ShieldAlert
						className="mt-0.5 size-4 shrink-0 text-red-400"
						aria-hidden="true"
					/>
					<div>
						<p className="font-semibold text-red-300">
							Trading suspended — contract paused
						</p>
						<p className="mt-0.5 text-red-200/80">
							Actions are disabled until the emergency pause is lifted by
							the admin.
						</p>
					</div>
				</div>
			)}
		</>
	);
}
