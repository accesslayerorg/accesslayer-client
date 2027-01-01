import { ShieldAlert, Snowflake } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { KeyFreezeStatus } from '@/hooks/useKeyFreeze';
import { useLocaleFormat } from '@/hooks/useLocaleFormat';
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
	const { t } = useTranslation();
	const { formatKeyPrice, formatDateTime } = useLocaleFormat();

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
							{t('swap.frozen.title')}
						</p>
						<p
							className="mt-0.5 text-orange-200/80"
							data-testid="trade-dialog-freeze-reason"
						>
							{keyFreeze.reason}{' '}
							{keyFreeze.expiresAt
								? t('swap.frozen.liftsOn', {
										date: formatDateTime(
											keyFreeze.expiresAtMs ?? keyFreeze.expiresAt
										),
									})
								: t('swap.frozen.indefinite')}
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
							{t('swap.priceFloor.title')}
						</p>
						<p
							className="mt-0.5 text-rose-200/80"
							data-testid="trade-dialog-price-floor-reason"
						>
							{t('swap.priceFloor.description', {
								price:
									priceFloorStroops != null
										? ` (${formatKeyPrice(priceFloorStroops)})`
										: '',
							})}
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
							{t('swap.paused.title')}
						</p>
						<p className="mt-0.5 text-red-200/80">
							{t('swap.paused.description')}
						</p>
					</div>
				</div>
			)}
		</>
	);
}
