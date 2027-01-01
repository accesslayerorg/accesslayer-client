import { useTranslation } from 'react-i18next';
import { useLocaleFormat } from '@/hooks/useLocaleFormat';
import DemoDataBanner from '@/components/common/DemoDataBanner';
import SpreadIndicator from '@/components/common/SpreadIndicator';
import KeyFeeTierIndicator from '@/components/common/KeyFeeTierIndicator';
import LaunchPenaltyWarning from '@/components/common/LaunchPenaltyWarning';
import HoldingCapWarning from '@/components/common/HoldingCapWarning';
import HoldingCapIndicator from '@/components/common/HoldingCapIndicator';
import NonceExpiryIndicator from '@/components/common/NonceExpiryIndicator';
import PermitAllowanceStep from '@/components/common/PermitAllowanceStep';
import TradeDialogAlerts from './TradeDialogAlerts';
import TradeAmountField from './TradeAmountField';
import TradeSummary from './TradeSummary';
import type { TradeDialogController } from './hooks/useTradeDialogController';

/** The trade form: alerts, price context, amount and summary (#1610). */
export default function TradeDialogBody({
	controller: c,
}: {
	controller: TradeDialogController;
}) {
	const { t } = useTranslation();
	const { formatKeyPrice } = useLocaleFormat();
	const {
		side,
		keyPriceStroops,
		keyConfig,
		isKeyConfigLoading = false,
		feeTier = null,
		isFeeTierLoading = false,
		keyFreeze = null,
		priceFloorStroops = null,
		creatorId,
		permitConfig,
		onOpenChange,
	} = c.props;
	const { guards, tradeNonce, activeAddress } = c;

	return (
		<>
			<DemoDataBanner feature={c.demoFeatures} className="mb-1" />

			<TradeDialogAlerts
				side={side}
				keyFreeze={keyFreeze}
				isFloorActive={guards.isFloorActive}
				priceFloorStroops={priceFloorStroops}
				isPaused={guards.isPaused}
			/>

			{side === 'buy' && keyPriceStroops != null && (
				<p className="text-sm text-white/60">
					{t('swap.unitPrice')}{' '}
					<span className="font-semibold text-amber-300/90 tabular-nums">
						{formatKeyPrice(keyPriceStroops)}
					</span>
				</p>
			)}

			{/* Configurable bid-ask spread between buy and sell price (#951) */}
			<SpreadIndicator
				buyPriceStroops={keyConfig?.buyPriceStroops}
				sellPriceStroops={keyConfig?.sellPriceStroops}
				spreadStroops={keyConfig?.spreadStroops}
				spreadBps={keyConfig?.spreadBps}
				isLoading={isKeyConfigLoading}
			/>

			<KeyFeeTierIndicator feeTier={feeTier} isLoading={isFeeTierLoading} />

			{side === 'sell' && (
				<LaunchPenaltyWarning
					visible={c.quote.launchPenalty.applies}
					penaltyBps={c.quote.launchPenalty.penaltyBps}
				/>
			)}

			{/* Holding cap indicator (#1015) — buy side only */}
			{side === 'buy' && c.hasExplicitHoldingCap && (
				<HoldingCapIndicator
					currentHoldings={c.props.availableHoldings}
					holdingCap={c.props.holdingCap}
					purchaseAmount={c.amount.parsedAmount}
					creatorName={c.props.creatorName}
				/>
			)}

			{/* Holding cap warning (#961) — buy side only */}
			{side === 'buy' && !c.hasExplicitHoldingCap && guards.capData && (
				<HoldingCapWarning data={guards.capData} />
			)}

			<div className="space-y-2">
				<TradeAmountField controller={c} />
				<TradeSummary controller={c} />
			</div>

			{/* Nonce expiry indicator for signed trade flows (buy, sell, transfer) */}
			{c.nonceTradeSide && Boolean(activeAddress) && (
				<NonceExpiryIndicator
					nonce={tradeNonce.nonce}
					formattedCountdown={tradeNonce.formattedCountdown}
					remainingSeconds={tradeNonce.remainingSeconds}
					isLoading={tradeNonce.isLoading}
					isRefreshing={tradeNonce.isRefreshing}
					error={tradeNonce.error}
					needsResignPrompt={tradeNonce.needsResignPrompt}
					onRetry={() => {
						void tradeNonce.refreshNonce();
					}}
				/>
			)}

			{/* Allowance approval step (#955) — shown when approval is needed for staking */}
			{guards.requiresAllowanceApproval && (
				<PermitAllowanceStep
					owner={activeAddress ?? ''}
					keyId={creatorId ?? ''}
					amount={c.amount.parsedAmount}
					permitConfig={permitConfig}
					isApproving={guards.isApproving}
					errorMessage={guards.approvalError}
					onApprove={() => {
						if (activeAddress) void guards.submitApproval(activeAddress);
					}}
					onPermitTransferComplete={result => {
						permitConfig?.onTransferComplete?.(result);
						onOpenChange(false);
					}}
				/>
			)}
		</>
	);
}
