import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Coins, Users } from 'lucide-react';
import { AsyncButton } from '@/components/ui/async-button';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import DemoDataBanner from '@/components/common/DemoDataBanner';
import TransactionHashRow from '@/components/common/TransactionHashRow';
import {
	getDeclareDividendErrorMessage,
	useAllKeyHolders,
	useDeclareDividendMutation,
} from '@/hooks/useKeyDividends';
import type {
	DeclareDividendResult,
	DividendTokenCode,
} from '@/types/keyDividend';
import {
	DEFAULT_DIVIDEND_TOKEN,
	DIVIDEND_PREVIEW_TOP_HOLDERS,
	DIVIDEND_TOKENS,
	MIN_DIVIDEND_AMOUNT,
	computeDividendHolderSummary,
	computeDividendPreview,
	formatDividendAmount,
	getDividendAmountError,
	parseDividendAmount,
} from '@/utils/dividendDeclaration.utils';
import { getSimulatedActionState } from '@/utils/demoMode.utils';
import { formatPercent } from '@/utils/numberFormat.utils';

const INPUT_CLASS =
	'h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 font-mono text-sm text-white placeholder:text-white/30 outline-none transition-colors focus:border-amber-400/50 disabled:opacity-50';

const SELECT_CLASS =
	'h-11 w-full rounded-lg border border-white/10 bg-[#06111f] px-3 font-mono text-sm text-white outline-none transition-colors focus:border-amber-400/50 disabled:opacity-50';

export interface DeclareDividendPanelProps {
	keyId: string;
	wallet?: string;
	className?: string;
}

function truncateAddress(address: string): string {
	if (address.length <= 12) return address;
	return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/**
 * Dividend declaration flow for the creator dashboard (#1657).
 *
 * The creator opens the declaration modal, enters a total amount and picks
 * the token, reviews the pro-rata preview for the top 10 holders, then
 * confirms. Confirming submits POST /keys/:id/dividends and triggers the
 * `declare_dividend` contract call; the success state shows the returned
 * `dividend_id` for reference.
 */
export default function DeclareDividendPanel({
	keyId,
	wallet,
	className,
}: DeclareDividendPanelProps) {
	const [open, setOpen] = useState(false);
	const [amountInput, setAmountInput] = useState('');
	const [token, setToken] = useState<DividendTokenCode>(
		DEFAULT_DIVIDEND_TOKEN
	);
	const [showValidation, setShowValidation] = useState(false);
	const [result, setResult] = useState<DeclareDividendResult | null>(null);

	const holdersState = useAllKeyHolders(keyId, open);
	const declareMutation = useDeclareDividendMutation(keyId, wallet);
	const simulated = getSimulatedActionState('key-dividends');

	const parsedAmount = parseDividendAmount(amountInput);
	const amountError =
		showValidation || amountInput.trim() !== ''
			? getDividendAmountError(amountInput, token)
			: null;
	const hasAmountError = amountError !== null;

	const summary = useMemo(
		() =>
			computeDividendHolderSummary(holdersState.holders, parsedAmount ?? 0),
		[holdersState.holders, parsedAmount]
	);

	const preview = useMemo(
		() => computeDividendPreview(holdersState.holders, parsedAmount ?? 0),
		[holdersState.holders, parsedAmount]
	);

	const canConfirm =
		!hasAmountError &&
		parsedAmount !== null &&
		parsedAmount >= MIN_DIVIDEND_AMOUNT &&
		!holdersState.isLoading &&
		!holdersState.isError &&
		summary.totalHolders > 0 &&
		!simulated.isBlocked;

	const resetDeclaration = () => {
		setAmountInput('');
		setToken(DEFAULT_DIVIDEND_TOKEN);
		setShowValidation(false);
		setResult(null);
	};

	const handleOpenChange = (next: boolean) => {
		if (declareMutation.isPending) return;
		setOpen(next);
		if (!next) resetDeclaration();
	};

	const handleOpen = () => {
		resetDeclaration();
		setOpen(true);
	};

	const handleConfirm = () => {
		setShowValidation(true);
		if (!canConfirm || parsedAmount === null) return;
		declareMutation.mutate(
			{ total_amount: parsedAmount, token, wallet },
			{
				onSuccess: declaration => {
					setResult(declaration);
				},
			}
		);
	};

	return (
		<section
			className={`rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8 ${className ?? ''}`}
			data-testid="declare-dividend-panel"
		>
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="flex items-center gap-3">
					<span className="flex size-9 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10 text-amber-400">
						<Coins className="size-5" aria-hidden="true" />
					</span>
					<div>
						<span className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-white/50">
							Dividends
						</span>
						<h2 className="mt-0.5 font-grotesque text-xl font-black tracking-tight text-white">
							Declare a dividend pool
						</h2>
					</div>
				</div>
				<Button
					type="button"
					onClick={handleOpen}
					className="rounded-xl bg-amber-400 px-5 py-2.5 font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300"
					data-testid="declare-dividend-open-button"
				>
					Declare Dividend
				</Button>
			</div>
			<p className="mt-3 text-sm text-white/55">
				Set aside a dividend pool and preview how it is shared pro-rata
				across your current key holders before submitting.
			</p>

			<Dialog open={open} onOpenChange={handleOpenChange}>
				<DialogContent
					className="max-h-[85vh] overflow-y-auto border-white/10 bg-[#0a1929] text-white sm:max-w-2xl"
					showCloseButton={!declareMutation.isPending}
					showEscapeHint={!declareMutation.isPending}
					onEscapeKeyDown={event => {
						if (declareMutation.isPending) event.preventDefault();
					}}
					onInteractOutside={event => {
						if (declareMutation.isPending) event.preventDefault();
					}}
					data-testid="declare-dividend-modal"
				>
					{result ? (
						<div data-testid="declare-dividend-success">
							<DialogHeader>
								<DialogTitle className="flex items-center gap-2 font-grotesque text-xl font-black text-white">
									<CheckCircle2
										className="size-5 text-emerald-400"
										aria-hidden="true"
									/>
									Dividend declared
								</DialogTitle>
								<DialogDescription className="text-sm text-white/55">
									The dividend pool was submitted successfully.
								</DialogDescription>
							</DialogHeader>

							<div className="mt-4 space-y-3 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4">
								<div>
									<span className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-emerald-200/70">
										Dividend ID
									</span>
									<p
										className="mt-1 break-all font-mono text-lg font-black text-emerald-300"
										data-testid="dividend-success-id"
									>
										{result.dividendId}
									</p>
								</div>
								<p className="text-sm text-white/70">
									{formatDividendAmount(
										result.record.totalAmount,
										result.record.token
									)}{' '}
									pool
									{result.record.holderCount > 0 && (
										<>
											{' · '}
											{result.record.holderCount} holder
											{result.record.holderCount === 1 ? '' : 's'}
										</>
									)}
								</p>
								<TransactionHashRow
									hash={result.hash}
									explorerUrl={result.explorerUrl}
									className="rounded-lg bg-white/5 px-2.5 py-1.5"
								/>
							</div>

							<DialogFooter className="mt-4 flex justify-end gap-3">
								<Button
									type="button"
									onClick={() => handleOpenChange(false)}
									className="rounded-xl bg-amber-400 px-5 py-2.5 font-bold text-slate-950 hover:bg-amber-300"
									data-testid="declare-dividend-done-button"
								>
									Done
								</Button>
							</DialogFooter>
						</div>
					) : (
						<>
							<DialogHeader>
								<DialogTitle className="font-grotesque text-xl font-black text-white">
									Declare Dividend
								</DialogTitle>
								<DialogDescription className="text-sm text-white/55">
									Enter the total dividend pool and choose a token. The
									preview shows each holder&apos;s estimated pro-rata
									share.
								</DialogDescription>
							</DialogHeader>

							<DemoDataBanner feature="key-dividends" />

							<form
								className="space-y-4"
								noValidate
								onSubmit={event => {
									event.preventDefault();
									handleConfirm();
								}}
							>
								<div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_9rem]">
									<div>
										<label
											htmlFor="declare-dividend-amount-input"
											className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70"
										>
											Total dividend amount
										</label>
										<input
											id="declare-dividend-amount-input"
											type="text"
											inputMode="decimal"
											placeholder={`Minimum ${MIN_DIVIDEND_AMOUNT} ${token}`}
											value={amountInput}
											onChange={event =>
												setAmountInput(event.target.value)
											}
											aria-invalid={hasAmountError}
											aria-describedby={
												hasAmountError
													? 'declare-dividend-amount-error'
													: undefined
											}
											className={INPUT_CLASS}
											data-testid="declare-dividend-amount-input"
										/>
									</div>
									<div>
										<label
											htmlFor="declare-dividend-token-select"
											className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70"
										>
											Token
										</label>
										<select
											id="declare-dividend-token-select"
											value={token}
											onChange={event =>
												setToken(
													event.target.value as DividendTokenCode
												)
											}
											className={SELECT_CLASS}
											data-testid="declare-dividend-token-select"
										>
											{DIVIDEND_TOKENS.map(code => (
												<option key={code} value={code}>
													{code}
												</option>
											))}
										</select>
									</div>
								</div>

								{hasAmountError && (
									<p
										id="declare-dividend-amount-error"
										role="alert"
										className="text-xs text-red-400"
										data-testid="declare-dividend-amount-error"
									>
										{amountError}
									</p>
								)}

								<div
									className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
									data-testid="declare-dividend-preview"
								>
									<div className="mb-3 flex flex-wrap items-center justify-between gap-3">
										<span className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-white/40">
											Distribution preview · top{' '}
											{DIVIDEND_PREVIEW_TOP_HOLDERS} holders
										</span>
										{holdersState.isLoading && (
											<span
												className="text-xs text-white/50"
												data-testid="declare-dividend-preview-loading"
											>
												Loading holders…
											</span>
										)}
									</div>

									{holdersState.isError ? (
										<div
											className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-200"
											data-testid="declare-dividend-preview-error"
										>
											<span>Could not load key holders.</span>
											<Button
												type="button"
												variant="outline"
												size="sm"
												onClick={holdersState.retry}
												className="border-white/20 text-white"
												data-testid="declare-dividend-retry-button"
											>
												Retry
											</Button>
										</div>
									) : !holdersState.isLoading &&
									  summary.totalHolders === 0 ? (
										<p
											className="py-3 text-sm text-white/50"
											data-testid="declare-dividend-preview-empty"
										>
											No key holders yet. A dividend pool can be
											declared once holders hold keys.
										</p>
									) : preview.length === 0 ? (
										<p
											className="py-3 text-sm text-white/50"
											data-testid="declare-dividend-preview-empty"
										>
											Enter an amount to preview each holder&apos;s
											estimated share.
										</p>
									) : (
										<div className="overflow-x-auto">
											<table
												className="w-full min-w-[420px] text-left text-sm"
												data-testid="declare-dividend-preview-table"
											>
												<thead className="border-b border-white/10 text-[0.65rem] uppercase tracking-wider text-white/45">
													<tr>
														<th
															scope="col"
															className="px-2 py-2 font-semibold"
														>
															Holder
														</th>
														<th
															scope="col"
															className="px-2 py-2 text-right font-semibold"
														>
															Keys
														</th>
														<th
															scope="col"
															className="px-2 py-2 text-right font-semibold"
														>
															Share
														</th>
														<th
															scope="col"
															className="px-2 py-2 text-right font-semibold"
														>
															Est. share
														</th>
													</tr>
												</thead>
												<tbody className="divide-y divide-white/5">
													{preview.map(entry => (
														<tr
															key={entry.walletAddress}
															data-testid={`declare-dividend-preview-row-${entry.walletAddress}`}
														>
															<td className="px-2 py-2.5">
																<span className="block truncate text-sm font-medium text-white/85">
																	{entry.displayName ||
																		truncateAddress(
																			entry.walletAddress
																		)}
																</span>
																<span className="block truncate font-mono text-[0.7rem] text-white/40">
																	{truncateAddress(
																		entry.walletAddress
																	)}
																</span>
															</td>
															<td className="px-2 py-2.5 text-right font-mono tabular-nums text-white/75">
																{entry.keyCount}
															</td>
															<td className="px-2 py-2.5 text-right font-mono tabular-nums text-white/60">
																{formatPercent(
																	entry.share * 100,
																	{
																		maximumFractionDigits: 2,
																	}
																)}
															</td>
															<td
																className="px-2 py-2.5 text-right font-mono font-bold tabular-nums text-amber-300"
																data-testid={`declare-dividend-preview-amount-${entry.walletAddress}`}
															>
																{formatDividendAmount(
																	entry.estimatedAmount,
																	token
																)}
															</td>
														</tr>
													))}
												</tbody>
											</table>
										</div>
									)}

									<div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-sm">
										<span className="flex items-center gap-1.5 text-white/60">
											<Users
												className="size-3.5"
												aria-hidden="true"
											/>
											Total holders:{' '}
											<span
												className="font-mono font-bold text-white"
												data-testid="declare-dividend-total-holders"
											>
												{summary.totalHolders}
											</span>
										</span>
										<span className="text-white/60">
											Est. average share:{' '}
											<span
												className="font-mono font-bold text-emerald-300"
												data-testid="declare-dividend-average-share"
											>
												{formatDividendAmount(
													summary.averageShare,
													token
												)}
											</span>
										</span>
									</div>
								</div>

								{simulated.isBlocked && simulated.blockedReason && (
									<p
										className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300"
										role="alert"
										data-testid="declare-dividend-blocked"
									>
										<AlertTriangle
											className="mt-0.5 size-4 shrink-0"
											aria-hidden="true"
										/>
										{simulated.blockedReason}
									</p>
								)}

								<DialogFooter className="mt-2 flex justify-end gap-3">
									<Button
										type="button"
										variant="outline"
										disabled={declareMutation.isPending}
										onClick={() => handleOpenChange(false)}
										className="border-white/10 text-white/80 hover:bg-white/10 hover:text-white"
										data-testid="declare-dividend-cancel-button"
									>
										Cancel
									</Button>
									<AsyncButton
										type="submit"
										isPending={declareMutation.isPending}
										pendingText="Submitting…"
										disabled={!canConfirm}
										title={simulated.blockedReason ?? undefined}
										className="rounded-xl bg-amber-400 px-5 py-2.5 font-bold text-slate-950 hover:bg-amber-300"
										data-testid="declare-dividend-confirm-button"
									>
										Confirm declaration
									</AsyncButton>
								</DialogFooter>

								{declareMutation.isError && (
									<p
										role="alert"
										className="rounded-xl border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-200"
										data-testid="declare-dividend-submit-error"
									>
										{getDeclareDividendErrorMessage(
											declareMutation.error
										)}
									</p>
								)}
							</form>
						</>
					)}
				</DialogContent>
			</Dialog>
		</section>
	);
}
