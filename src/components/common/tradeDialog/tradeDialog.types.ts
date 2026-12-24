import type { KeyFreezeStatus } from '@/hooks/useKeyFreeze';
import type { FeeBreakdown } from '@/utils/pricePreview.utils';
import type { KeyConfig } from '@/services/course.service';
import type { KeyFeeTier } from '@/utils/keyFeeTier.utils';
import type { SlippageBounds } from '@/utils/slippageTolerance.utils';
import type { NetworkFeeDataProvider } from '@/utils/transactionFee.utils';
import type { PermitAllowanceConfig } from '@/types/permit';
import type { SignedTradePayload } from '@/utils/tradeSigning.utils';
import type { Signer } from '@/lib/signing/types';

export type TradeSide = 'buy' | 'sell' | 'stake' | 'transfer';

export interface TradeDialogProps {
	open: boolean;
	side: TradeSide;
	creatorName: string;
	/** Creator / course ID — used to look up the holding cap. */
	creatorId?: string;
	availableHoldings: number;
	/** Per-key price in stroops, shown on the buy confirmation step. */
	keyPriceStroops?: number | null;
	/** Current key supply for estimating sell proceeds. */
	currentSupply?: number | null;
	/** Protocol fee in basis points for fee preview (defaults to FEE_BOUNDS.DEFAULT_FEE_BPS) */
	protocolFeeBps?: number;
	/** Creator fee in basis points for fee preview (defaults to FEE_BOUNDS.DEFAULT_FEE_BPS) */
	creatorFeeBps?: number;
	/** Ledger sequence the key was created at, from the key detail API. */
	createdAtLedger?: number | null;
	/** Current network ledger sequence, used to evaluate the 7-day launch window. */
	currentLedger?: number | null;
	/** Early-sell penalty in basis points, from the key detail API. */
	launchPenaltyBps?: number | null;
	/** Max buy quantity allowed per transaction; null means no limit. */
	maxBuyQuantity?: number | null;
	/** Max keys a wallet may hold for this creator; null/undefined means unlimited (#1015). */
	holdingCap?: number | null;
	/** Keys still available to mint for this creator; null means no ceiling (#753). */
	availableSupply?: number | null;
	/** Live key trading config carrying the bid-ask spread (#951). */
	keyConfig?: KeyConfig | null;
	/** Whether the key config query is still loading. */
	isKeyConfigLoading?: boolean;
	/** Active fee tier & 24h volume progress for this key. */
	feeTier?: KeyFeeTier | null;
	/** Whether the fee tier query is still loading. */
	isFeeTierLoading?: boolean;
	/** Optional sell quantity to prefill when opening the dialog. */
	initialAmount?: number;
	/** Key-level circuit breaker threshold in percent (defaults to keyConfig or 15%) (#1034). */
	circuitBreakerThresholdPercent?: number | null;
	/** Key-level circuit breaker threshold in basis points (defaults to keyConfig or 1500) (#1034). */
	circuitBreakerThresholdBps?: number | null;
	/** Whether to display the confirmation modal step before submission (#919). Defaults to false. */
	requireConfirmation?: boolean;
	/** True when an admin has paused trading for this specific key (#777). */
	tradingPaused?: boolean;
	/**
	 * Active admin freeze on this key (#1121). While set, the amount input
	 * and confirm button are disabled and the freeze reason is surfaced as
	 * the tooltip and an inline alert.
	 */
	keyFreeze?: KeyFreezeStatus | null;
	/** Configured price floor in stroops (#1152). */
	priceFloorStroops?: number | null;
	/** Whether the price floor is active (spot <= floor) (#1152). */
	priceFloorActive?: boolean;
	/** Optional XLM/USD spot rate for the confirmation fee USD equivalent (#994). */
	xlmUsdRate?: number | null;
	onOpenChange: (open: boolean) => void;
	onConfirm: (
		amount: number,
		pricePreview?: FeeBreakdown | null,
		slippage?: SlippageBounds | null,
		signedTrade?: SignedTradePayload | null
	) => Promise<void> | void;
	isSubmitting?: boolean;
	networkFeeEstimateProvider?: NetworkFeeDataProvider;
	/** Optional wallet address override (otherwise uses wagmi account). */
	walletAddress?: string;
	/** Optional signer used to sign the nonce-bound trade payload. */
	signer?: Signer | null;
	/**
	 * Optional signed-permit capability. When omitted or unsupported, staking
	 * keeps the standard approve-then-transfer flow.
	 */
	permitConfig?: PermitAllowanceConfig;
}

export type NetworkFeeEstimateState =
	| { status: 'idle' | 'loading' | 'error'; fee: null }
	| { status: 'success'; fee: number };
