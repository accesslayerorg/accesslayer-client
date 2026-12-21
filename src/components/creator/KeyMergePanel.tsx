import { useMemo, useState } from 'react';
import {
	AlertTriangle,
	ArrowLeft,
	CheckCircle2,
	GitMerge,
	Loader2,
	ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import MigrationWindowTracker from '@/components/common/MigrationWindowTracker';
import { cn } from '@/lib/utils';
import {
	useInitiateKeyMergeMutation,
	useKeyMergeConfig,
	useKeyMergeForKey,
	useOwnedCreatorKeys,
} from '@/hooks/useKeyMerge';
import { useStellarWallet } from '@/hooks/useStellarWallet';
import {
	DEFAULT_KEY_MERGE_CONFIG,
} from '@/services/keyMerge.service';
import {
	buildMergeCandidates,
	buildMergeSignPayload,
	computeMergedSupply,
	DEFAULT_MERGE_RATIO_BPS,
	formatMergeRatio,
	getMergeRatioBreakdown,
	MAX_MERGE_RATIO_BPS,
	MIN_MERGE_RATIO_BPS,
	parseMergeRatioBps,
	validateMergeRatioBps,
} from '@/utils/keyMerge.utils';
import { formatPercent, formatNumber } from '@/utils/numberFormat.utils';
import type { Course } from '@/services/course.service';

export interface KeyMergePanelProps {
	/** Key A — the key whose creator dashboard is open. */
	keyId: string;
	/** Display name of key A. */
	currentKeyName?: string;
	/** Symbol of key A, when known. */
	currentKeySymbol?: string;
	/** Current supply of key A. */
	currentKeySupply?: number;
	/** Current holder count of key A. */
	currentKeyHolderCount?: number;
	/** Connected wallet — only its owned keys appear in the selector. */
	walletAddress?: string;
	/** Optional known creator records used to enrich supply/holder data. */
	knownKeys?: Array<
		Pick<
			Course,
			'id' | 'title' | 'name' | 'creatorShareSupply' | 'holderCount'
		>
	>;
	/** Optional signing override for multi-sig confirmation (tests). */
	onSign?: (payload: string) => Promise<string>;
	className?: string;
}

type MergeStep = 'configure' | 'confirm';

const fieldClass =
	'w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 outline-none transition-colors focus:border-amber-400/40 focus:ring-[3px] focus:ring-amber-400/20 disabled:opacity-50';

/**
 * Merge Keys flow for the creator admin panel (#1648).
 *
 * Step 1: select a second key owned by the connected wallet and set
 * `merge_ratio_a_bps`, with a live preview of the estimated merged supply and
 * ratio breakdown. Step 2: confirm, signing the merge payload when the admin
 * config requires multi-sig. Once initiated, the migration window tracker
 * shows the countdown and migrated holder percentage for both source keys.
 */
export default function KeyMergePanel({
	keyId,
	currentKeyName,
	currentKeySymbol,
	currentKeySupply = 0,
	currentKeyHolderCount = 0,
	walletAddress,
	knownKeys,
	onSign,
	className,
}: KeyMergePanelProps) {
	const [step, setStep] = useState<MergeStep>('configure');
	const [selectedSecondKeyId, setSelectedSecondKeyId] = useState('');
	const [ratioInput, setRatioInput] = useState(
		String(DEFAULT_MERGE_RATIO_BPS)
	);
	const [submitError, setSubmitError] = useState<string | null>(null);

	const { activeSigner } = useStellarWallet();
	const ownedKeysQuery = useOwnedCreatorKeys(walletAddress);
	const configQuery = useKeyMergeConfig(true);
	const mergeQuery = useKeyMergeForKey(keyId);
	const initiate = useInitiateKeyMergeMutation();

	const mergeConfig = configQuery.data ?? DEFAULT_KEY_MERGE_CONFIG;
	const requiresMultiSig = mergeConfig.requiresMultiSig;

	const candidates = useMemo(
		() =>
			buildMergeCandidates(
				ownedKeysQuery.data ?? [],
				walletAddress,
				keyId,
				knownKeys ?? []
			),
		[ownedKeysQuery.data, walletAddress, keyId, knownKeys]
	);

	const selectedKey =
		candidates.find(candidate => candidate.id === selectedSecondKeyId) ??
		null;

	const parsedRatio = parseMergeRatioBps(ratioInput);
	const ratioError =
		parsedRatio == null
			? 'Enter a valid merge ratio in basis points.'
			: validateMergeRatioBps(parsedRatio);
	const ratioBps = parsedRatio ?? DEFAULT_MERGE_RATIO_BPS;
	const previewSupply = computeMergedSupply({
		supplyA: currentKeySupply,
		supplyB: selectedKey?.supply ?? 0,
		mergeRatioABps: ratioBps,
	});
	const breakdown = getMergeRatioBreakdown({
		supplyA: currentKeySupply,
		supplyB: selectedKey?.supply ?? 0,
		mergeRatioABps: ratioBps,
	});
	const canContinue = Boolean(selectedKey) && !ratioError;

	const activeMerge = mergeQuery.data ?? initiate.data?.merge ?? null;

	const handleConfirm = async () => {
		if (!selectedKey || ratioError) return;
		setSubmitError(null);
		try {
			let signature: string | undefined;
			let signer: string | undefined;

			if (requiresMultiSig) {
				const payload = buildMergeSignPayload({
					keyAId: keyId,
					keyBId: selectedKey.id,
					mergeRatioABps: ratioBps,
				});
				if (onSign) {
					signature = await onSign(payload);
				} else if (activeSigner?.signMessage) {
					signature = await activeSigner.signMessage(payload);
				} else {
					throw new Error(
						'The connected wallet cannot sign this merge action.'
					);
				}
				signer = walletAddress ?? '';
			}

			await initiate.mutateAsync({
				keyAId: keyId,
				keyBId: selectedKey.id,
				mergeRatioABps: ratioBps,
				...(signature ? { signature, signer } : {}),
				supplyA: currentKeySupply,
				supplyB: selectedKey.supply,
				holdersTotalA: currentKeyHolderCount,
				holdersTotalB: selectedKey.holderCount,
			});
		} catch (error) {
			setSubmitError(
				error instanceof Error
					? error.message
					: 'The key merge could not be initiated.'
			);
		}
	};

	if (activeMerge) {
		return (
			<div className={cn('space-y-4', className)} data-testid="key-merge-panel">
				<div className="flex flex-wrap items-center gap-2">
					<span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-xs font-bold text-sky-200">
						<CheckCircle2 className="size-3.5" aria-hidden="true" />
						Merge initiated
					</span>
				</div>
				<MigrationWindowTracker merge={activeMerge} />
			</div>
		);
	}

	return (
		<div className={cn('space-y-6', className)} data-testid="key-merge-panel">
			{step === 'configure' ? (
				<div className="space-y-6" data-testid="merge-configure-step">
					<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
						<div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
							<p className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40">
								Key A (current)
							</p>
							<p className="mt-1 text-sm font-semibold text-white">
								{currentKeyName ?? keyId}
								{currentKeySymbol ? (
									<span className="ml-2 font-mono text-xs text-amber-300">
										{currentKeySymbol}
									</span>
								) : null}
							</p>
							<p className="mt-1 text-xs text-white/50">
								Supply {formatNumber(currentKeySupply)} &middot;{' '}
								{formatNumber(currentKeyHolderCount)} holders
							</p>
						</div>

						<div className="space-y-1.5">
							<label
								htmlFor="merge-second-key-select"
								className="text-xs font-bold uppercase tracking-[0.18em] text-white/50"
							>
								Second key to merge
							</label>
							<select
								id="merge-second-key-select"
								data-testid="merge-second-key-select"
								className={fieldClass}
								value={selectedSecondKeyId}
								disabled={initiate.isPending}
								onChange={event =>
									setSelectedSecondKeyId(event.target.value)
								}
							>
								<option value="" className="bg-[#06111f]">
									{ownedKeysQuery.isLoading
										? 'Loading your keys…'
										: 'Select a key owned by your wallet'}
								</option>
								{candidates.map(candidate => (
									<option
										key={candidate.id}
										value={candidate.id}
										className="bg-[#06111f]"
									>
										{candidate.name}
										{candidate.symbol ? ` (${candidate.symbol})` : ''}
									</option>
								))}
							</select>
							{ownedKeysQuery.isError && (
								<p
									role="alert"
									className="text-xs font-semibold text-rose-400"
									data-testid="merge-owned-keys-error"
								>
									We couldn&apos;t load your owned keys. Please try again.
								</p>
							)}
							{!ownedKeysQuery.isLoading &&
								!ownedKeysQuery.isError &&
								candidates.length === 0 && (
									<p
										className="text-xs text-white/45"
										data-testid="merge-no-owned-keys"
									>
										No other keys owned by the connected wallet are
										available to merge.
									</p>
								)}
						</div>
					</div>

					<div className="space-y-1.5">
						<label
							htmlFor="merge-ratio-a-bps"
							className="text-xs font-bold uppercase tracking-[0.18em] text-white/50"
						>
							Merge ratio for key A (basis points)
						</label>
						<input
							id="merge-ratio-a-bps"
							name="merge_ratio_a_bps"
							data-testid="merge-ratio-input"
							type="number"
							inputMode="numeric"
							min={MIN_MERGE_RATIO_BPS}
							max={MAX_MERGE_RATIO_BPS}
							step={1}
							className={fieldClass}
							value={ratioInput}
							disabled={initiate.isPending}
							onChange={event => setRatioInput(event.target.value)}
						/>
						<p className="text-xs text-white/45">
							10,000 bps = 1:1. Each key A becomes{' '}
							<span className="font-mono text-amber-300">
								{formatMergeRatio(ratioBps)}
							</span>{' '}
							of merged keys; key B converts 1:1.
						</p>
						{ratioError && ratioInput !== '' && (
							<p
								role="alert"
								className="text-xs font-semibold text-rose-400"
								data-testid="merge-ratio-error"
							>
								{ratioError}
							</p>
						)}
					</div>

					<div
						className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.05] p-4 md:p-5"
						data-testid="merge-preview-card"
					>
						<div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
							<GitMerge className="size-3.5" aria-hidden="true" />
							Preview
						</div>
						{selectedKey ? (
							<div className="mt-4 space-y-4">
								<div className="flex flex-wrap items-baseline justify-between gap-2">
									<span className="text-xs text-white/55">
										Estimated merged supply
									</span>
									<span
										className="font-mono text-lg font-bold text-amber-300 tabular-nums"
										data-testid="merge-estimated-supply"
									>
										{formatNumber(previewSupply, {
											maximumFractionDigits: 4,
										})}
									</span>
								</div>
								<dl
									className="space-y-2 text-sm"
									data-testid="merge-ratio-breakdown"
								>
									<div className="flex flex-wrap items-baseline justify-between gap-2">
										<dt className="text-white/55">
											{selectedKey ? currentKeyName ?? keyId : keyId} (A)
											&middot; {formatNumber(currentKeySupply)} &times;{' '}
											{formatNumber(breakdown.ratioA, {
												maximumFractionDigits: 4,
											})}
										</dt>
										<dd className="font-mono text-white/80">
											{formatNumber(breakdown.contributionA, {
												maximumFractionDigits: 4,
											})}{' '}
											merged (
											{formatPercent(breakdown.shareA, {
												maximumFractionDigits: 1,
											})}
											)
										</dd>
									</div>
									<div className="flex flex-wrap items-baseline justify-between gap-2">
										<dt className="text-white/55">
											{selectedKey.name} (B) &middot;{' '}
											{formatNumber(selectedKey.supply)} &times; 1
										</dt>
										<dd className="font-mono text-white/80">
											{formatNumber(breakdown.contributionB, {
												maximumFractionDigits: 4,
											})}{' '}
											merged (
											{formatPercent(breakdown.shareB, {
												maximumFractionDigits: 1,
											})}
											)
										</dd>
									</div>
								</dl>
							</div>
						) : (
							<p className="mt-3 text-sm text-white/50">
								Select a second key to preview the estimated merged supply
								and ratio breakdown.
							</p>
						)}
					</div>

					<Button
						type="button"
						data-testid="merge-continue-button"
						disabled={!canContinue || initiate.isPending}
						onClick={() => setStep('confirm')}
						className="w-full rounded-xl bg-amber-400 font-bold text-slate-950 hover:bg-amber-300 sm:w-auto"
					>
						Review merge
					</Button>
				</div>
			) : (
				<div className="space-y-6" data-testid="merge-confirmation-step">
					<div className="flex items-start gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 text-rose-200">
						<AlertTriangle
							className="mt-0.5 size-5 shrink-0 text-rose-400"
							aria-hidden="true"
						/>
						<div className="text-sm">
							<p className="font-semibold">Confirm key merge</p>
							<p className="mt-1 text-white/70">
								{currentKeyName ?? keyId} and {selectedKey?.name ?? 'the selected key'}{' '}
								will be merged. Holders migrate their balances during the
								migration window.
							</p>
						</div>
					</div>

					<dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
						<div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
							<dt className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40">
								Key A ratio
							</dt>
							<dd className="mt-1 font-mono text-sm font-semibold text-white">
								{formatMergeRatio(ratioBps)}
							</dd>
						</div>
						<div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
							<dt className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40">
								Estimated merged supply
							</dt>
							<dd
								className="mt-1 font-mono text-sm font-semibold text-amber-300"
								data-testid="merge-confirm-estimated-supply"
							>
								{formatNumber(previewSupply, { maximumFractionDigits: 4 })}
							</dd>
						</div>
						<div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
							<dt className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40">
								Second key
							</dt>
							<dd className="mt-1 text-sm font-semibold text-white">
								{selectedKey?.name}
							</dd>
						</div>
					</dl>

					{requiresMultiSig && (
						<div
							className="flex items-start gap-3 rounded-2xl border border-sky-400/25 bg-sky-400/10 p-4 text-sky-100"
							data-testid="merge-multisig-notice"
						>
							<ShieldCheck
								className="mt-0.5 size-5 shrink-0 text-sky-300"
								aria-hidden="true"
							/>
							<div className="text-sm">
								<p className="font-semibold">
									Multi-sig confirmation required
								</p>
								<p className="mt-1 text-white/65">
									{mergeConfig.requiredSignatures} of{' '}
									{mergeConfig.totalSigners || 'the configured'} admin
									signatures are required before the merge executes. Signing
									with the connected wallet submits the first signature.
								</p>
							</div>
						</div>
					)}

					{submitError && (
						<p
							role="alert"
							className="text-sm font-semibold text-rose-400"
							data-testid="merge-submit-error"
						>
							{submitError}
						</p>
					)}

					<div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
						<Button
							type="button"
							variant="outline"
							data-testid="merge-back-button"
							disabled={initiate.isPending}
							onClick={() => {
								setSubmitError(null);
								setStep('configure');
							}}
							className="rounded-xl border-white/15 bg-white/5 font-bold text-white hover:bg-white/10"
						>
							<ArrowLeft className="size-4" aria-hidden="true" />
							Back
						</Button>
						<Button
							type="button"
							data-testid="merge-confirm-button"
							disabled={initiate.isPending || !selectedKey || Boolean(ratioError)}
							onClick={() => void handleConfirm()}
							className="rounded-xl bg-amber-400 font-bold text-slate-950 hover:bg-amber-300"
						>
							{initiate.isPending ? (
								<Loader2 className="size-4 animate-spin" aria-hidden="true" />
							) : requiresMultiSig ? (
								<ShieldCheck className="size-4" aria-hidden="true" />
							) : (
								<GitMerge className="size-4" aria-hidden="true" />
							)}
							{initiate.isPending
								? 'Submitting merge…'
								: requiresMultiSig
									? 'Sign & initiate merge'
									: 'Confirm & initiate merge'}
						</Button>
					</div>
				</div>
			)}
		</div>
	);
}
