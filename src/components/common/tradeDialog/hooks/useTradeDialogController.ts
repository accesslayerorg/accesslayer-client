import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAccount } from 'wagmi';
import { FEE_BOUNDS } from '@/constants/fees';
import { useFeeDiscount } from '@/hooks/useFeeDiscount';
import { useTradeNonce } from '@/hooks/useTradeNonce';
import { DEFAULT_SLIPPAGE_TOLERANCE_PERCENT } from '@/utils/slippageTolerance.utils';
import { normalizeCreatorDisplayName } from '@/utils/creatorDisplayName.utils';
import { getSimulatedActionState } from '@/utils/demoMode.utils';
import type { TradeDialogProps } from '../tradeDialog.types';
import {
	TRADE_SIDE_DEMO_FEATURE,
	getConfirmLabel,
	getTradeDescription,
	getTradeTitle,
	getUnavailableReason,
	isNonceTradeSide,
	validateTradeAmount,
} from '../tradeDialog.utils';
import { useTradeAmount } from './useTradeAmount';
import { usePricePreview } from './usePricePreview';
import { useNetworkFeeEstimate } from './useNetworkFeeEstimate';
import { useDynamicFeeRates } from './useDynamicFeeRates';
import { useTradeQuote } from './useTradeQuote';
import { useTradeGuards } from './useTradeGuards';
import { isHighPriceImpact } from '@/utils/priceImpact.utils';
import { PRICE_IMPACT_THRESHOLD_PERCENT } from '@/utils/priceImpact.utils';
import { usePricePreviewFailureLogging } from './usePricePreviewFailureLogging';
import { useTradeSubmission } from './useTradeSubmission';

/**
 * Composes the trade dialog hooks into the state its views render (#1610).
 * Behaviour matches the previous single-component implementation.
 */
export function useTradeDialogController(props: TradeDialogProps) {
	const { t } = useTranslation();
	const {
		open,
		side,
		creatorName,
		creatorId,
		availableHoldings,
		keyPriceStroops,
		currentSupply,
		protocolFeeBps = FEE_BOUNDS.DEFAULT_FEE_BPS,
		creatorFeeBps = FEE_BOUNDS.DEFAULT_FEE_BPS,
		createdAtLedger,
		currentLedger,
		launchPenaltyBps,
		maxBuyQuantity = null,
		holdingCap = null,
		availableSupply = null,
		keyConfig,
		initialAmount,
		circuitBreakerThresholdPercent,
		circuitBreakerThresholdBps,
		requireConfirmation = false,
		tradingPaused = false,
		keyFreeze = null,
		priceFloorStroops = null,
		priceFloorActive,
		xlmUsdRate = null,
		onConfirm,
		isSubmitting = false,
		networkFeeEstimateProvider,
		walletAddress,
		signer = null,
	} = props;

	const { address } = useAccount();
	const activeAddress = walletAddress ?? address;
	const nonceTradeSide = isNonceTradeSide(side);
	const tradeNonce = useTradeNonce({
		walletAddress: activeAddress,
		enabled: open && nonceTradeSide,
	});
	const nonceBusy =
		nonceTradeSide &&
		Boolean(activeAddress) &&
		(tradeNonce.isLoading || tradeNonce.isRefreshing);

	const hasExplicitHoldingCap =
		holdingCap != null && Number.isFinite(holdingCap) && holdingCap > 0;

	const guards = useTradeGuards({
		side,
		creatorId,
		availableHoldings,
		holdingCap,
		tradingPaused,
		keyFreeze,
		priceFloorActive,
		keyPriceStroops,
		priceFloorStroops,
	});

	const amount = useTradeAmount({
		open,
		side,
		isSubmitting,
		maxBuyable: guards.maxBuyable,
		availableHoldings,
		maxBuyQuantity,
	});
	const { parsedAmount } = amount;

	const [slippageTolerancePercent, setSlippageTolerancePercent] = useState(
		DEFAULT_SLIPPAGE_TOLERANCE_PERCENT
	);
	const [acknowledgedImpactKey, setAcknowledgedImpactKey] = useState<
		string | null
	>(null);

	// Loyalty fee discount (#1173) — shown on the buy confirmation step.
	const { data: feeDiscount } = useFeeDiscount(activeAddress);

	const preview = usePricePreview({
		side,
		parsedAmount,
		keyPriceStroops,
		currentSupply,
		protocolFeeBps,
		creatorFeeBps,
	});

	const validationError = validateTradeAmount({
		amountText: amount.amountText,
		parsedAmount,
		side,
		availableHoldings,
		atCap: guards.atCap,
		maxBuyable: guards.maxBuyable,
		maxBuyQuantity,
		availableSupply,
		isPaused: guards.isPaused,
		keyFreeze,
		isFloorActive: guards.isFloorActive,
		t,
	});
	const amountValid = validationError === null;
	const showError = amount.touched && validationError !== null;

	const feeRates = useDynamicFeeRates({
		open,
		creatorId,
		creatorName,
		protocolFeeBps,
		creatorFeeBps,
	});

	const quote = useTradeQuote({
		side,
		parsedAmount,
		amountValid,
		keyPriceStroops,
		currentSupply,
		createdAtLedger,
		currentLedger,
		launchPenaltyBps,
		pricePreview: preview.pricePreview,
		slippageTolerancePercent,
		keyConfig,
		circuitBreakerThresholdPercent,
		circuitBreakerThresholdBps,
		dynamicFeeRates: feeRates.rates,
		xlmUsdRate,
	});

	const impactWarningActive =
		amountValid &&
		isHighPriceImpact(
			quote.priceImpactPercent,
			PRICE_IMPACT_THRESHOLD_PERCENT
		);
	const impactAcknowledgementKey = `${side}:${parsedAmount}:${currentSupply ?? 0}`;
	const impactAcknowledged =
		acknowledgedImpactKey === impactAcknowledgementKey;

	const { networkFeeCopy } = useNetworkFeeEstimate({
		open,
		amountValid,
		provider: networkFeeEstimateProvider,
		parsedAmount,
		side,
	});

	const failureLogging = usePricePreviewFailureLogging({
		open,
		side,
		keyPriceStroops,
		estimatedProceedsStroops: quote.estimatedProceedsStroops,
		creatorName,
		parsedAmount,
	});

	// Capture whatever had focus right before dialog opened; restore on close.
	const triggerElementRef = useRef<HTMLElement | null>(null);
	const amountInputRef = useRef<HTMLInputElement | null>(null);

	// On open: reset state, kick off allowance check + cap fetch.
	useEffect(() => {
		if (open) {
			triggerElementRef.current =
				document.activeElement as HTMLElement | null;
			amount.reset(initialAmount);
			preview.reset();
			setSlippageTolerancePercent(DEFAULT_SLIPPAGE_TOLERANCE_PERCENT);
			failureLogging.reset();
		}
		if (open && side === 'stake' && activeAddress) {
			// Store actions catch their own failures and expose status/error.
			void guards.checkAllowance(activeAddress);
		}
		if (
			open &&
			side === 'buy' &&
			creatorId &&
			activeAddress &&
			!hasExplicitHoldingCap
		) {
			void guards.fetchCap(creatorId, activeAddress);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps -- Refresh allowance and cap when the relevant dialog inputs change.
	}, [open, side, activeAddress, creatorId, initialAmount]);

	const simulatedTrade = getSimulatedActionState(
		TRADE_SIDE_DEMO_FEATURE[side]
	);
	// Stub-backed reads shown in this dialog, listed alongside the action.
	const demoFeatures = [
		TRADE_SIDE_DEMO_FEATURE[side],
		'contract-pause-status',
		...(side === 'buy' ? ['holding-caps'] : []),
	];

	const capExceeded =
		side === 'buy' &&
		!guards.atCap &&
		guards.maxBuyable !== null &&
		Number.isFinite(parsedAmount) &&
		parsedAmount > guards.maxBuyable;

	const confirmDisabled =
		simulatedTrade.isBlocked ||
		!amountValid ||
		isSubmitting ||
		guards.isApproving ||
		guards.isAllowanceChecking ||
		quote.isCircuitBreakerBreached ||
		(quote.exceedsLiquidityDepth && !impactAcknowledged) ||
		guards.atCap ||
		guards.isPaused ||
		guards.frozen ||
		(side === 'sell' && guards.isFloorActive) ||
		guards.requiresAllowanceApproval ||
		nonceBusy ||
		(impactWarningActive && !impactAcknowledged);

	const submission = useTradeSubmission({
		side,
		activeAddress,
		tradeNonce,
		creatorId,
		creatorName,
		parsedAmount,
		pricePreview: preview.pricePreview,
		slippageBounds: quote.slippageBounds,
		signer,
		confirmDisabled,
		requireConfirmation,
		onConfirm,
		incrementHolding: guards.incrementHolding,
	});

	const displayCreatorName =
		normalizeCreatorDisplayName(creatorName) || 'Unnamed creator';

	return {
		props,
		activeAddress,
		nonceTradeSide,
		tradeNonce,
		guards,
		amount,
		preview,
		quote,
		feeRates,
		feeDiscount: feeDiscount ?? null,
		networkFeeCopy,
		slippageTolerancePercent,
		setSlippageTolerancePercent,
		validationError,
		amountValid,
		showError,
		impactWarningActive,
		impactAcknowledged,
		impactAcknowledgementKey,
		setAcknowledgedImpactKey,
		simulatedTrade,
		demoFeatures,
		confirmDisabled,
		hasExplicitHoldingCap,
		submission,
		isBusy: isSubmitting || guards.isApproving,
		title: getTradeTitle(side, t),
		description: getTradeDescription(side, displayCreatorName, t),
		confirmLabel: getConfirmLabel({
			side,
			isCircuitBreakerBreached: quote.isCircuitBreakerBreached,
			atCap: guards.atCap,
			capExceeded,
			hasExplicitHoldingCap,
			frozen: guards.frozen,
			isPaused: guards.isPaused,
			isFloorActive: guards.isFloorActive,
			t,
		}),
		unavailableReason: getUnavailableReason({
			simulatedBlockedReason: simulatedTrade.blockedReason,
			keyFreeze,
			globalPaused: guards.globalPaused,
			side,
			isFloorActive: guards.isFloorActive,
			t,
		}),
		triggerElementRef,
		amountInputRef,
	};
}

export type TradeDialogController = ReturnType<typeof useTradeDialogController>;
