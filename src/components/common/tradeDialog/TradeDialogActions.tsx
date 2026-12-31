import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { StableButtonContent } from '@/components/ui/stable-button-content';
import { UnavailableAction } from '@/components/ui/unavailable-action';
import type { TradeDialogController } from './hooks/useTradeDialogController';

/** Cancel and confirm buttons (#1610). */
export default function TradeDialogActions({
	controller: c,
	isMobile = false,
}: {
	controller: TradeDialogController;
	isMobile?: boolean;
}) {
	const { t } = useTranslation();
	const { side, isSubmitting = false, onOpenChange } = c.props;
	const { guards, preview } = c;

	return (
		<>
			<Button
				type="button"
				variant="ghost"
				onClick={() => onOpenChange(false)}
				disabled={c.isBusy}
				data-focus-order="2"
				data-testid="trade-dialog-cancel"
			>
				{t('swap.cancel')}
			</Button>
			<UnavailableAction
				disabled={
					c.simulatedTrade.isBlocked ||
					guards.frozen ||
					guards.paused ||
					(side === 'sell' && guards.isFloorActive)
				}
				reason={c.unavailableReason}
			>
				<Button
					type="button"
					onClick={() => {
						void c.submission.handleConfirm();
					}}
					disabled={
						c.confirmDisabled ||
						(side === 'buy' &&
							(preview.previewLoading ||
								preview.previewError != null)) ||
						guards.paused
					}
					aria-busy={isSubmitting || undefined}
					title={
						c.guards.isPaused
							? t('swap.paused.confirmTooltip')
							: (c.unavailableReason ?? undefined)
					}
					data-focus-order="3"
					data-testid="trade-dialog-confirm"
					className={isMobile ? 'min-h-11' : undefined}
				>
					<StableButtonContent
						isLoading={isSubmitting}
						loadingLabel={t('swap.submitting')}
					>
						{c.confirmLabel}
					</StableButtonContent>
				</Button>
			</UnavailableAction>
		</>
	);
}
