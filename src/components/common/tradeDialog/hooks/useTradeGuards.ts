import { useShallow } from 'zustand/react/shallow';
import type { KeyFreezeStatus } from '@/hooks/useKeyFreeze';
import { useGlobalPause } from '@/hooks/useGlobalPause';
import {
	useContractPausedStore,
	selectIsPaused,
} from '@/hooks/useContractPausedStore';
import {
	useAllowanceStore,
	selectNeedsApproval,
} from '@/hooks/useAllowanceStore';
import {
	useHoldingCapStore,
	isAtHoldingCap,
	remainingCapacity,
} from '@/hooks/useHoldingCapStore';
import type { TradeSide } from '../tradeDialog.types';
import { resolveFloorActive } from '../tradeDialog.utils';

export interface UseTradeGuardsOptions {
	side: TradeSide;
	creatorId: string | undefined;
	availableHoldings: number;
	holdingCap?: number | null;
	tradingPaused: boolean;
	keyFreeze: KeyFreezeStatus | null;
	priceFloorActive: boolean | undefined;
	keyPriceStroops: number | null | undefined;
	priceFloorStroops: number | null;
}

/**
 * Everything that can block a trade (#1610): contract pause (#953),
 * platform/key pause (#777), admin freeze (#1121), price floor (#1152),
 * staking allowance (#955) and holding cap (#961).
 */
export function useTradeGuards({
	side,
	creatorId,
	availableHoldings,
	holdingCap,
	tradingPaused,
	keyFreeze,
	priceFloorActive,
	keyPriceStroops,
	priceFloorStroops,
}: UseTradeGuardsOptions) {
	const isPaused = useContractPausedStore(selectIsPaused);

	const {
		status: allowanceStatus,
		checkAllowance,
		submitApproval,
	} = useAllowanceStore(
		useShallow(s => ({
			status: s.status,
			checkAllowance: s.checkAllowance,
			submitApproval: s.submitApproval,
		}))
	);
	const needsApproval = useAllowanceStore(selectNeedsApproval);
	const isApproving = allowanceStatus === 'approving';
	const approvalError =
		allowanceStatus === 'error'
			? (useAllowanceStore.getState().errorMessage ?? null)
			: null;

	const { caps, fetchCap, incrementHolding } = useHoldingCapStore(
		useShallow(s => ({
			caps: s.caps,
			fetchCap: s.fetchCap,
			incrementHolding: s.incrementHolding,
		}))
	);
	const capData = creatorId ? caps[creatorId] : undefined;
	const hasExplicitHoldingCap =
		holdingCap != null && Number.isFinite(holdingCap) && holdingCap > 0;
	const atCap = hasExplicitHoldingCap
		? side === 'buy' && availableHoldings >= holdingCap
		: capData
			? isAtHoldingCap(capData)
			: false;
	const maxBuyable = hasExplicitHoldingCap
		? Math.max(0, holdingCap - availableHoldings)
		: capData
			? remainingCapacity(capData)
			: null;

	const { paused: globalPaused } = useGlobalPause();
	// Trading is blocked by a platform-wide pause OR a pause on this key (#777).
	const paused = globalPaused || tradingPaused;
	// Admin freeze on this key (#1121) blocks trading with freeze-specific copy.
	const frozen = keyFreeze != null;
	// Price floor active (#1152) blocks sell trades when spot price <= floor price.
	const isFloorActive = resolveFloorActive(
		priceFloorActive,
		keyPriceStroops,
		priceFloorStroops
	);

	const isAllowanceChecking =
		side === 'stake' && allowanceStatus === 'checking';
	const requiresAllowanceApproval = side === 'stake' && needsApproval;

	return {
		isPaused,
		globalPaused,
		paused,
		frozen,
		isFloorActive,
		checkAllowance,
		submitApproval,
		isApproving,
		approvalError,
		isAllowanceChecking,
		requiresAllowanceApproval,
		capData,
		atCap,
		maxBuyable,
		fetchCap,
		incrementHolding,
	};
}
