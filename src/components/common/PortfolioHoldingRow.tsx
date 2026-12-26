import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import LockupCountdown from '@/components/common/LockupCountdown';
import ReinvestDividendDialog from '@/components/common/ReinvestDividendDialog';
import DeprecationNotice from '@/components/common/DeprecationNotice';
import ExitNoticeBanner from '@/components/common/ExitNoticeBanner';
import ReportIssueButton from '@/components/common/ReportIssueButton';
import SocialShareButton from '@/components/common/SocialShareButton';
import RedeemKeyDialog from '@/components/common/RedeemKeyDialog';
import BatchTransferModal from '@/components/common/BatchTransferModal';
import GiftKeyModal from '@/components/common/GiftKeyModal';
import { computeRemainingLockupSeconds } from '@/utils/lockupCountdown.utils';
import { formatNumber } from '@/utils/numberFormat.utils';
import {
	formatDisplayKeyPrice,
	resolveCreatorKeyPriceStroops,
} from '@/utils/keyPriceDisplay.utils';
import {
	calculatePositionPnL,
	formatPnLDisplay,
	formatPnLPercentage,
	getPnLTone,
	getPnLToneChipClassName,
	type HeldKeyPosition,
} from '@/utils/portfolioValue.utils';
import {
	hasUnclaimedDividend,
	xlmToStroops,
} from '@/utils/reinvestDividend.utils';
import { isKeyDeprecated } from '@/utils/keyDeprecation.utils';
import {
	computeRemainingCooldownSeconds,
	formatCooldownDuration,
} from '@/utils/buyCooldown.utils';
import {
	useKeyLockup,
	useRemainingUnlockSeconds,
	isKeyLockupActive,
} from '@/hooks/useKeyLockup';
import KeyLockupBadge from '@/components/common/KeyLockupBadge';
import { formatUnlockCountdown } from '@/utils/lockupCountdown.utils';
import type { BatchTransferRecipient } from '@/utils/batchTransfer.utils';

import {
	TrendingUp,
	TrendingDown,
	Minus,
	MoreVertical,
	Users,
	Gift,
} from 'lucide-react';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Course } from '@/services/course.service';
import { cn } from '@/lib/utils';
import { useGlobalPause } from '@/hooks/useGlobalPause';
import { UnavailableAction } from '@/components/ui/unavailable-action';
import { useAccount } from 'wagmi';
import RentalEscrowNotice from '@/components/rentals/RentalEscrowNotice';
import { useWalletRentals } from '@/hooks/useKeyRentals';
import {
	getEscrowedKeyQuantity,
	RENTAL_ESCROW_REASON,
} from '@/utils/keyRental.utils';

export interface PortfolioHoldingRowProps {
	position: HeldKeyPosition;
	creator?: Course;
	onBuy?: (creatorId: string) => void;
	onSell?: (creatorId: string) => void;
	onReinvest?: (creatorId: string) => Promise<void> | void;
	onRedeem?: (creatorId: string) => Promise<void> | void;
	onFreeze?: (position: HeldKeyPosition) => void;
	onUnfreeze?: (position: HeldKeyPosition) => void;
	onTransfer?: (creatorId: string) => void;
	onBatchTransfer?: (position: HeldKeyPosition) => void;
	onBatchTransferSubmit?: (
		recipients: BatchTransferRecipient[],
		creatorId: string
	) => Promise<void> | void;
	onGift?: (position: HeldKeyPosition) => void;
	onBurn?: (creatorId: string) => void;
	isSubmitting?: boolean;
	isReinvesting?: boolean;
	isRedeeming?: boolean;
	isNetworkMismatch?: boolean;
}

export const PortfolioHoldingRow: React.FC<PortfolioHoldingRowProps> = ({
	position,
	creator,
	onBuy,
	onSell,
	onReinvest,
	onRedeem,
	onFreeze,
	onUnfreeze,
	onTransfer,
	onBatchTransfer,
	onBatchTransferSubmit,
	onGift,
	onBurn,
	isSubmitting = false,
	isReinvesting = false,
	isRedeeming = false,
	isNetworkMismatch = false,
}) => {
	const initialRemaining = computeRemainingLockupSeconds(
		position.last_buy_timestamp
	);
	const [isLocked, setIsLocked] = useState(initialRemaining > 0);
	const [reinvestOpen, setReinvestOpen] = useState(false);
	const [redeemOpen, setRedeemOpen] = useState(false);
	const [batchTransferOpen, setBatchTransferOpen] = useState(false);
	const [giftOpen, setGiftOpen] = useState(false);
	const [isExpanded, setIsExpanded] = useState(false);
	const { address: connectedWalletAddress } = useAccount();
	// #1360 — keys listed for rent stay escrowed by the rental contract, so
	// they are not part of the sellable or transferable balance.
	const { data: walletRentals } = useWalletRentals(connectedWalletAddress);
	const rentalEscrowedQuantity = getEscrowedKeyQuantity(
		walletRentals ?? [],
		connectedWalletAddress,
		position.creatorId
	);
	const frozenQuantity = position.frozenQuantity ?? 0;
	const liquidQuantity = Math.max(
		0,
		(position.liquidQuantity ?? position.quantity ?? 0) -
			rentalEscrowedQuantity
	);
	const isLiquidEmpty = liquidQuantity <= 0;
	const isBlockedByRentalEscrow = rentalEscrowedQuantity > 0 && isLiquidEmpty;
	const hasDividends = hasUnclaimedDividend(position.unclaimedDividend);
	const keyPriceStroops = resolveCreatorKeyPriceStroops(position);
	const deprecated = isKeyDeprecated(creator);
	const { paused } = useGlobalPause();

	// #1163 — server-side lock-up status for this wallet and key. While a
	// lock-up is in effect the Sell button stays disabled and the badge
	// shows the unlock countdown; both drop automatically at expiry.
	const { data: keyLockup } = useKeyLockup(
		position.creatorId,
		connectedWalletAddress
	);
	const lockupRemainingSeconds = useRemainingUnlockSeconds(
		keyLockup?.unlockAt
	);
	const isPositionLocked = isKeyLockupActive(
		keyLockup,
		lockupRemainingSeconds
	);

	const deprecationEndsAt =
		(creator as {
			deprecation?: { migrationWindowEndsAt?: string; expiresAt?: string };
		})?.deprecation?.migrationWindowEndsAt ||
		(creator as { deprecation?: { expiresAt?: string } })?.deprecation
			?.expiresAt ||
		(creator as { retirementNoticeExpiresAt?: string | null })
			?.retirementNoticeExpiresAt ||
		null;
	const [deprecationRemainingSeconds, setDeprecationRemainingSeconds] =
		useState(() => computeRemainingCooldownSeconds(deprecationEndsAt));

	useEffect(() => {
		if (!deprecated || !deprecationEndsAt) {
			setDeprecationRemainingSeconds(0);
			return;
		}
		const tick = () =>
			setDeprecationRemainingSeconds(
				computeRemainingCooldownSeconds(deprecationEndsAt)
			);
		tick();
		const intervalId = window.setInterval(tick, 1000);
		return () => window.clearInterval(intervalId);
	}, [deprecated, deprecationEndsAt]);

	const showDeprecationNotice =
		deprecated && (!deprecationEndsAt || deprecationRemainingSeconds > 0);
	const deprecationWindowLabel = deprecationEndsAt
		? `${formatCooldownDuration(deprecationRemainingSeconds)} left`
		: 'Exit window active';

	// #935 — unrealised P&L for this position: what the keys would fetch if sold
	// at the current bonding-curve sell price, less what was paid for them.
	const positionPnL = calculatePositionPnL(position);
	const pnlTone = getPnLTone(positionPnL.unrealisedPnLStroops);
	const PnlIcon =
		pnlTone === 'positive'
			? TrendingUp
			: pnlTone === 'negative'
				? TrendingDown
				: Minus;
	const pnlLabel =
		positionPnL.status === 'loading'
			? 'Refreshing price'
			: positionPnL.status === 'unavailable'
				? 'Unavailable'
				: positionPnL.unrealisedPnLStroops == null
					? 'No cost basis'
					: `${formatPnLDisplay(positionPnL.unrealisedPnLStroops)} (${formatPnLPercentage(
							positionPnL.pnlPercentage ?? 0
						)})`;

	// #998 — the per-key trade cooldown disables both buy and sell for the
	// window configured by the creator; the countdown drives the labels.

	const handleConfirmReinvest = async () => {
		if (!onReinvest) return;
		await onReinvest(position.creatorId);
		setReinvestOpen(false);
	};

	const handleConfirmRedeem = async () => {
		if (!onRedeem) return;
		await onRedeem(position.creatorId);
		setRedeemOpen(false);
	};

	const handleBatchTransferClick = () => {
		setBatchTransferOpen(true);
		onBatchTransfer?.(position);
	};

	const handleGiftClick = () => {
		setGiftOpen(true);
		onGift?.(position);
	};

	return (
		<>
			{creator?.isRetiring && (
				<ExitNoticeBanner
					creator={creator}
					holdingsCount={liquidQuantity}
					onSellNow={onSell ? () => onSell(position.creatorId) : undefined}
					className="mb-3"
				/>
			)}
			<div
				className={cn(
					'flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-opacity sm:flex-row sm:items-center sm:justify-between',
					position.pending && 'opacity-60'
				)}
				data-testid="portfolio-holding-row"
			>
				<div className="min-w-0 flex-1">
					<button
						type="button"
						className="flex items-center gap-2 text-left"
						onClick={() => setIsExpanded(value => !value)}
						aria-expanded={isExpanded}
						data-testid="holding-expand-button"
					>
						<span className="truncate text-sm font-bold text-white">
							{creator?.title ?? 'Unknown creator'}
						</span>
						{showDeprecationNotice && (
							<span className="inline-flex items-center gap-2">
								<DeprecationNotice reason={creator?.deprecationReason} />
								<span
									className="text-[0.65rem] font-medium text-amber-300/80"
									data-testid="holding-deprecation-window"
								>
									{deprecationWindowLabel}
								</span>
							</span>
						)}
						{position.pending && (
							<span className="inline-flex items-center gap-1 rounded-full bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-400">
								<span className="size-2.5 animate-spin rounded-full border-2 border-amber-400/30 border-t-amber-400" />
								Pending
							</span>
						)}
					</button>
					{creator && (
						<SocialShareButton
							share={{
								context: 'key',
								keyName: creator.title || 'this key',
								priceXlm: formatDisplayKeyPrice(
									resolveCreatorKeyPriceStroops(position)
								),
								change24h: creator.change24h,
								url:
									typeof window !== 'undefined'
										? `${window.location.origin}/creator/${position.creatorId}`
										: `/creator/${position.creatorId}`,
							}}
							title={`Share ${creator.title || 'this key'}`}
							className="ml-1 h-auto px-1.5 py-0.5"
							data-testid="portfolio-row-share-button"
						/>
					)}
					{creator && (
						<ReportIssueButton
							keyId={position.creatorId}
							keyName={creator.title}
							className="ml-1 h-auto px-1.5 py-0.5"
						/>
					)}
					<div className="mt-1 text-xs text-white/55">
						{formatNumber(position.quantity)} keys ·{' '}
						{position.isPriceLoading
							? 'Refreshing price'
							: position.isPriceStale
								? 'Price stale'
								: formatDisplayKeyPrice(
										resolveCreatorKeyPriceStroops(position)
									)}
					</div>
					<div
						className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
						data-testid="holding-pnl"
					>
						<span className="text-white/45">
							Avg buy{' '}
							<span className="font-semibold text-white/80">
								{positionPnL.averagePurchasePriceStroops == null
									? '—'
									: formatDisplayKeyPrice(
											positionPnL.averagePurchasePriceStroops
										)}
							</span>
						</span>
						<span className="text-white/45">
							Current{' '}
							<span className="font-semibold text-white/80">
								{positionPnL.currentValueStroops == null
									? '—'
									: formatDisplayKeyPrice(
											positionPnL.currentValueStroops
										)}
							</span>
						</span>
						<span
							className={cn(
								'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.65rem] font-semibold',
								getPnLToneChipClassName(
									positionPnL.unrealisedPnLStroops
								)
							)}
							data-testid="holding-pnl-value"
							data-pnl-tone={pnlTone}
							title="Unrealised P&L: current bonding curve sell price less average purchase price"
						>
							<PnlIcon className="size-3" aria-hidden="true" />
							<span>{pnlLabel}</span>
						</span>
						<span className="sr-only">unrealised P&amp;L</span>
					</div>
					{hasDividends && (
						<span
							className="mt-2 inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[0.65rem] font-semibold text-emerald-400"
							title="Unclaimed dividend balance available to reinvest"
							data-testid="unclaimed-dividend-badge"
						>
							<TrendingUp className="size-3" aria-hidden="true" />
							<span>
								{formatDisplayKeyPrice(
									xlmToStroops(position.unclaimedDividend)
								)}{' '}
								unclaimed
							</span>
						</span>
					)}
				</div>

				<div className="flex items-center gap-3 shrink-0">
					{!deprecated && (
						<LockupCountdown
							lastBuyTimestamp={position.last_buy_timestamp}
							onExpire={() => setIsLocked(false)}
						/>
					)}
					{!deprecated && (
						<KeyLockupBadge unlockAt={keyLockup?.unlockAt} />
					)}

					<div className="flex items-center gap-2">
						{deprecated ? (
							onRedeem && (
								<Button
									size="sm"
									className="rounded-xl"
									onClick={() => setRedeemOpen(true)}
									disabled={
										isNetworkMismatch || isSubmitting || isRedeeming
									}
									data-testid="holding-redeem-button"
								>
									Redeem
								</Button>
							)
						) : (
							<>
								{onReinvest && hasDividends && (
									<Button
										size="sm"
										variant="outline"
										className="rounded-xl"
										onClick={() => setReinvestOpen(true)}
										disabled={
											isNetworkMismatch ||
											isSubmitting ||
											isReinvesting
										}
										data-testid="holding-reinvest-button"
									>
										Reinvest
									</Button>
								)}
								{onBuy && (
									<UnavailableAction
										disabled={paused}
										reason="Trading is currently paused"
									>
										<Button
											size="sm"
											className="rounded-xl"
											onClick={() => onBuy(position.creatorId)}
											disabled={
												isNetworkMismatch || isSubmitting || paused
											}
											data-testid="holding-buy-button"
										>
											Buy
										</Button>
									</UnavailableAction>
								)}
								{onSell && (
									<UnavailableAction
										disabled={
											paused ||
											isPositionLocked ||
											isBlockedByRentalEscrow
										}
										reason={
											paused
												? 'Trading is currently paused'
												: isPositionLocked
													? `LockupActive: Selling is disabled while this position is under lock-up. Unlocks in ${formatUnlockCountdown(lockupRemainingSeconds)}.`
													: RENTAL_ESCROW_REASON
										}
									>
										<Button
											size="sm"
											variant="outline"
											className="rounded-xl"
											onClick={() => onSell(position.creatorId)}
											disabled={
												isLocked ||
												isPositionLocked ||
												isLiquidEmpty ||
												isNetworkMismatch ||
												isSubmitting ||
												paused
											}
											data-testid="holding-sell-button"
										>
											Sell
										</Button>
									</UnavailableAction>
								)}
								{(onBatchTransfer ||
									onTransfer ||
									onGift ||
									onFreeze ||
									onUnfreeze ||
									onBurn) && (
									<DropdownMenu>
										<DropdownMenuTrigger asChild>
											<Button
												size="sm"
												variant="ghost"
												className="size-8 p-0 text-white/70 hover:bg-white/10 hover:text-white"
												aria-label="Actions"
												data-testid="holding-action-menu-trigger"
												disabled={isNetworkMismatch || isSubmitting}
											>
												<MoreVertical className="size-4" />
											</Button>
										</DropdownMenuTrigger>
										<DropdownMenuContent
											align="end"
											className="w-44 border border-white/10 bg-slate-900/95 backdrop-blur-md"
											data-testid="holding-action-menu"
										>
											{onBatchTransfer && (
												<DropdownMenuItem
													onClick={handleBatchTransferClick}
													disabled={isLiquidEmpty || isSubmitting}
													data-testid="holding-action-batch-transfer"
													className="cursor-pointer"
												>
													<Users className="mr-2 size-4 text-amber-400" />
													Batch Transfer
												</DropdownMenuItem>
											)}
											{onGift && (
												<DropdownMenuItem
													onClick={handleGiftClick}
													disabled={isLiquidEmpty || isSubmitting}
													data-testid="holding-action-gift"
													className="cursor-pointer"
												>
													<Gift className="mr-2 size-4 text-amber-400" />
													Gift
												</DropdownMenuItem>
											)}
											{onTransfer && (
												<DropdownMenuItem
													onClick={() =>
														onTransfer(position.creatorId)
													}
													disabled={isLiquidEmpty || isSubmitting}
													data-testid="holding-action-transfer"
													className="cursor-pointer"
												>
													Transfer
												</DropdownMenuItem>
											)}
											{onFreeze && (
												<DropdownMenuItem
													onClick={() => onFreeze(position)}
													disabled={isLiquidEmpty || isSubmitting}
													data-testid="holding-action-freeze"
													className="cursor-pointer"
												>
													Freeze
												</DropdownMenuItem>
											)}
											{onUnfreeze && (
												<DropdownMenuItem
													onClick={() => onUnfreeze(position)}
													disabled={
														frozenQuantity <= 0 || isSubmitting
													}
													data-testid="holding-action-unfreeze"
													className="cursor-pointer"
												>
													Unfreeze
												</DropdownMenuItem>
											)}
											{onBurn && (
												<DropdownMenuItem
													onClick={() =>
														onBurn(position.creatorId)
													}
													disabled={isLiquidEmpty || isSubmitting}
													data-testid="holding-action-burn"
													className="cursor-pointer text-red-400 focus:text-red-300"
												>
													Burn
												</DropdownMenuItem>
											)}
										</DropdownMenuContent>
									</DropdownMenu>
								)}
							</>
						)}
					</div>
				</div>
				{isExpanded && (
					<div
						className="basis-full border-t border-white/10 pt-4"
						data-testid="self-freeze-section"
					>
						<div className="flex flex-wrap items-end justify-between gap-4">
							<div>
								<h3 className="text-sm font-bold text-white">
									Self-freeze
								</h3>
								<dl className="mt-2 flex gap-5 text-xs text-white/55">
									<div>
										<dt>Frozen</dt>
										<dd className="font-semibold text-white">
											{formatNumber(frozenQuantity)} keys
										</dd>
									</div>
									<div>
										<dt>Liquid</dt>
										<dd className="font-semibold text-white">
											{formatNumber(liquidQuantity)} keys
										</dd>
									</div>
								</dl>
							</div>
							<div className="flex flex-wrap gap-2">
								{onFreeze && (
									<Button
										size="sm"
										variant="outline"
										onClick={() => onFreeze(position)}
										disabled={isLiquidEmpty || isSubmitting}
										data-testid="holding-freeze-button"
									>
										Freeze
									</Button>
								)}
								{onUnfreeze && (
									<Button
										size="sm"
										variant="outline"
										onClick={() => onUnfreeze(position)}
										disabled={frozenQuantity <= 0 || isSubmitting}
										data-testid="holding-unfreeze-button"
									>
										Unfreeze
									</Button>
								)}
								{onTransfer && (
									<Button
										size="sm"
										variant="outline"
										onClick={() => onTransfer(position.creatorId)}
										disabled={isLiquidEmpty || isSubmitting}
										data-testid="holding-transfer-button"
									>
										Transfer
									</Button>
								)}
								{onBatchTransfer && (
									<Button
										size="sm"
										variant="outline"
										onClick={handleBatchTransferClick}
										disabled={isLiquidEmpty || isSubmitting}
										data-testid="holding-batch-transfer-button"
									>
										Batch Transfer
									</Button>
								)}
								{onGift && (
									<Button
										size="sm"
										variant="outline"
										onClick={handleGiftClick}
										disabled={isLiquidEmpty || isSubmitting}
										data-testid="holding-gift-button"
									>
										Gift
									</Button>
								)}
								{onBurn && (
									<Button
										size="sm"
										variant="outline"
										onClick={() => onBurn(position.creatorId)}
										disabled={isLiquidEmpty || isSubmitting}
										data-testid="holding-burn-button"
									>
										Burn
									</Button>
								)}
							</div>
						</div>
					</div>
				)}
			</div>

			<RentalEscrowNotice
				escrowedQuantity={rentalEscrowedQuantity}
				className="mt-2"
			/>

			{onBatchTransfer && (
				<BatchTransferModal
					open={batchTransferOpen}
					onOpenChange={setBatchTransferOpen}
					creatorId={position.creatorId}
					creatorName={creator?.title ?? 'this creator'}
					liquidBalance={liquidQuantity}
					isSubmitting={isSubmitting}
					onConfirm={onBatchTransferSubmit}
				/>
			)}

			{giftOpen && (
				<GiftKeyModal
					open
					onOpenChange={setGiftOpen}
					keyId={position.creatorId}
					keyName={creator?.title ?? 'this creator'}
					availableBalance={liquidQuantity}
					isSubmitting={isSubmitting}
				/>
			)}

			{onReinvest && hasDividends && position.unclaimedDividend != null && (
				<ReinvestDividendDialog
					open={reinvestOpen}
					creatorName={creator?.title ?? 'this creator'}
					unclaimedDividend={position.unclaimedDividend}
					keyPriceStroops={keyPriceStroops}
					onOpenChange={setReinvestOpen}
					onConfirm={handleConfirmReinvest}
					isSubmitting={isReinvesting}
				/>
			)}

			{deprecated && onRedeem && (
				<RedeemKeyDialog
					open={redeemOpen}
					creatorName={creator?.title ?? 'this creator'}
					quantity={position.quantity ?? 0}
					priceFields={position}
					deprecationReason={creator?.deprecationReason}
					onOpenChange={setRedeemOpen}
					onConfirm={handleConfirmRedeem}
					isSubmitting={isRedeeming}
				/>
			)}
		</>
	);
};

export default PortfolioHoldingRow;
