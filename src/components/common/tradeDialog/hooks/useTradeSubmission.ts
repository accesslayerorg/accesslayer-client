import { useState } from 'react';
import showToast from '@/utils/toast.util';
import { getSignatureErrorMessage } from '@/utils/errorHandling.utils';
import {
	signTradePayload,
	type SignedTradePayload,
} from '@/utils/tradeSigning.utils';
import type { FeeBreakdown } from '@/utils/pricePreview.utils';
import type { SlippageBounds } from '@/utils/slippageTolerance.utils';
import type { Signer } from '@/lib/signing/types';
import type { useTradeNonce } from '@/hooks/useTradeNonce';
import type { TradeSide } from '../tradeDialog.types';
import { isNonceTradeSide } from '../tradeDialog.utils';

type TradeNonce = ReturnType<typeof useTradeNonce>;

export interface UseTradeSubmissionOptions {
	side: TradeSide;
	activeAddress: string | undefined;
	tradeNonce: TradeNonce;
	creatorId: string | undefined;
	creatorName: string;
	parsedAmount: number;
	pricePreview: FeeBreakdown | null;
	slippageBounds: SlippageBounds | null;
	signer: Signer | null;
	confirmDisabled: boolean;
	requireConfirmation: boolean;
	onConfirm: (
		amount: number,
		pricePreview?: FeeBreakdown | null,
		slippage?: SlippageBounds | null,
		signedTrade?: SignedTradePayload | null
	) => Promise<void> | void;
	incrementHolding: (creatorId: string, amount: number) => void;
}

/**
 * Trade submission (#1610): signs the nonce-bound payload for buy, sell and
 * transfer (#trade signing), calls `onConfirm`, records new holdings and
 * handles the optional confirmation step (#919) and stale nonces.
 */
export function useTradeSubmission({
	side,
	activeAddress,
	tradeNonce,
	creatorId,
	creatorName,
	parsedAmount,
	pricePreview,
	slippageBounds,
	signer,
	confirmDisabled,
	requireConfirmation,
	onConfirm,
	incrementHolding,
}: UseTradeSubmissionOptions) {
	const [confirmationOpen, setConfirmationOpen] = useState(false);

	const executeConfirmedTrade = async () => {
		if (isNonceTradeSide(side) && activeAddress) {
			tradeNonce.clearResignPrompt();
			const freshNonce = await tradeNonce.ensureFreshNonce();
			const signedTrade = freshNonce
				? await signTradePayload({
						action: side,
						wallet: activeAddress,
						creatorId: creatorId ?? creatorName,
						amount: parsedAmount,
						nonce: freshNonce,
						maxPriceStroops: slippageBounds?.maxPriceStroops ?? null,
						minPriceStroops: slippageBounds?.minPriceStroops ?? null,
						signer,
					})
				: null;
			if (signedTrade) {
				await onConfirm(
					parsedAmount,
					pricePreview,
					slippageBounds,
					signedTrade
				);
			} else {
				await onConfirm(parsedAmount, pricePreview, slippageBounds);
			}
		} else {
			await onConfirm(parsedAmount, pricePreview, slippageBounds);
		}
		if (side === 'buy' && creatorId) {
			incrementHolding(creatorId, parsedAmount);
		}
	};

	const handleConfirm = async () => {
		if (confirmDisabled) return;
		if (requireConfirmation) {
			setConfirmationOpen(true);
			return;
		}
		try {
			await executeConfirmedTrade();
		} catch (error) {
			const handledStale = await tradeNonce.handleNonceError(error);
			if (handledStale) {
				showToast.error(
					'Signing nonce expired or was already used. A fresh nonce has been loaded — please sign again.'
				);
				return;
			}
			showToast.error(getSignatureErrorMessage(error));
		}
	};

	return {
		confirmationOpen,
		setConfirmationOpen,
		executeConfirmedTrade,
		handleConfirm,
	};
}
