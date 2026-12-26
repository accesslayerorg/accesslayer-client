import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Skeleton from '@/components/ui/skeleton';
import { useKeyStaking } from '@/hooks/useKeyStaking';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRate(rate: number): string {
	return `${(rate * 100).toFixed(2)}% APY`;
}

function formatXlm(value: number): string {
	return `${value.toFixed(4)} XLM`;
}

function cooldownLabel(endsAt: string): string {
	const ms = new Date(endsAt).getTime() - Date.now();
	if (ms <= 0) return '';
	const hours = Math.ceil(ms / 3_600_000);
	return hours < 24
		? `${hours}h remaining`
		: `${Math.ceil(hours / 24)}d remaining`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StakeModal({
	currentRate,
	maxAmount,
	isStaking,
	onStake,
	onClose,
}: {
	currentRate: number;
	maxAmount: number;
	isStaking: boolean;
	onStake: (amount: number) => void;
	onClose: () => void;
}) {
	const [input, setInput] = useState('');
	const parsed = parseInt(input, 10);
	const valid = Number.isInteger(parsed) && parsed > 0 && parsed <= maxAmount;
	const estimatedApy = valid ? formatRate(currentRate) : '—';

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
			<div className="w-full max-w-sm rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
				<h2 className="mb-4 font-jakarta text-lg font-semibold text-white">
					Stake keys
				</h2>
				<p className="mb-1 text-xs text-white/50">Amount (whole keys)</p>
				<Input
					type="number"
					min={1}
					max={maxAmount}
					value={input}
					onChange={e => setInput(e.target.value)}
					placeholder={`Max ${maxAmount}`}
					className="mb-3"
				/>
				<p className="mb-5 text-sm text-white/60">
					Estimated APY at current rate:{' '}
					<span className="font-semibold text-amber-400">{estimatedApy}</span>
				</p>
				<div className="flex gap-3">
					<Button
						variant="outline"
						className="flex-1"
						onClick={onClose}
						disabled={isStaking}
					>
						Cancel
					</Button>
					<Button
						className="flex-1"
						disabled={!valid || isStaking}
						onClick={() => { onStake(parsed); onClose(); }}
					>
						{isStaking ? 'Staking…' : 'Stake'}
					</Button>
				</div>
			</div>
		</div>
	);
}

function UnstakeModal({
	maxAmount,
	cooldownSeconds,
	isUnstaking,
	onUnstake,
	onClose,
}: {
	maxAmount: number;
	cooldownSeconds: number;
	isUnstaking: boolean;
	onUnstake: (amount: number) => void;
	onClose: () => void;
}) {
	const [input, setInput] = useState('');
	const parsed = parseInt(input, 10);
	const valid = Number.isInteger(parsed) && parsed > 0 && parsed <= maxAmount;
	const hasCooldown = cooldownSeconds > 0;

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
			<div className="w-full max-w-sm rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
				<h2 className="mb-4 font-jakarta text-lg font-semibold text-white">
					Unstake keys
				</h2>
				{hasCooldown && (
					<p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
						⚠ Unstaking triggers a{' '}
						{cooldownSeconds >= 86_400
							? `${Math.ceil(cooldownSeconds / 86_400)}-day`
							: `${Math.ceil(cooldownSeconds / 3_600)}-hour`}{' '}
						cooldown before keys are returned.
					</p>
				)}
				<p className="mb-1 text-xs text-white/50">Amount (whole keys)</p>
				<Input
					type="number"
					min={1}
					max={maxAmount}
					value={input}
					onChange={e => setInput(e.target.value)}
					placeholder={`Max ${maxAmount}`}
					className="mb-5"
				/>
				<div className="flex gap-3">
					<Button
						variant="outline"
						className="flex-1"
						onClick={onClose}
						disabled={isUnstaking}
					>
						Cancel
					</Button>
					<Button
						className="flex-1"
						disabled={!valid || isUnstaking}
						onClick={() => { onUnstake(parsed); onClose(); }}
					>
						{isUnstaking ? 'Unstaking…' : 'Unstake'}
					</Button>
				</div>
			</div>
		</div>
	);
}

// ─── Main panel ───────────────────────────────────────────────────────────────

export interface KeyStakingPanelProps {
	/** Creator key id. */
	keyId: string;
	/** Connected wallet address, or undefined when not authenticated. */
	userAddress: string | undefined;
	/** Keys available to stake (wallet's unstaked balance for this key). */
	availableBalance: number;
}

/**
 * Key staking panel for the creator key profile page (#1593).
 *
 * Shows pool-level current_rate and total_staked, the wallet's staked
 * amount, accrued rewards, and stake / unstake / claim controls.
 * Both pool and position data poll every 30 s.
 */
export default function KeyStakingPanel({
	keyId,
	userAddress,
	availableBalance,
}: KeyStakingPanelProps) {
	const [showStakeModal, setShowStakeModal] = useState(false);
	const [showUnstakeModal, setShowUnstakeModal] = useState(false);

	const {
		currentRate,
		totalStaked,
		cooldownSeconds,
		isPoolLoading,
		stakedAmount,
		accruedRewards,
		cooldownEndsAt,
		stake,
		unstake,
		claimRewards,
		isStaking,
		isUnstaking,
		isClaiming,
	} = useKeyStaking(keyId, userAddress);

	const inCooldown = Boolean(
		cooldownEndsAt && new Date(cooldownEndsAt).getTime() > Date.now()
	);

	if (isPoolLoading) {
		return (
			<section className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md">
				<Skeleton className="mb-3 h-5 w-40" />
				<Skeleton className="mb-2 h-4 w-32" />
				<Skeleton className="h-4 w-28" />
			</section>
		);
	}

	return (
		<>
			<section
				data-testid="key-staking-panel"
				className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8"
			>
				{/* Header */}
				<div className="mb-5 flex items-center gap-2">
					<TrendingUp className="size-5 text-amber-400" aria-hidden="true" />
					<h2 className="font-jakarta text-base font-semibold text-white">
						Key Staking
					</h2>
				</div>

				{/* Pool stats */}
				<div className="mb-5 grid grid-cols-2 gap-4">
					<div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
						<p className="mb-0.5 text-xs text-white/50">Current rate</p>
						<p
							data-testid="staking-current-rate"
							className="font-jakarta text-sm font-semibold text-amber-400"
						>
							{currentRate != null ? formatRate(currentRate) : '—'}
						</p>
					</div>
					<div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
						<p className="mb-0.5 text-xs text-white/50">Total staked</p>
						<p
							data-testid="staking-total-staked"
							className="font-jakarta text-sm font-semibold text-white"
						>
							{totalStaked != null ? `${totalStaked.toLocaleString()} keys` : '—'}
						</p>
					</div>
				</div>

				{/* Wallet position — only shown when connected */}
				{userAddress && (
					<>
						<div className="mb-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
							<p className="mb-0.5 text-xs text-white/50">Your staked keys</p>
							<p
								data-testid="staking-staked-amount"
								className="font-jakarta text-sm font-semibold text-white"
							>
								{stakedAmount.toLocaleString()}
							</p>
						</div>

						{/* Cooldown notice */}
						{inCooldown && cooldownEndsAt && (
							<p
								data-testid="staking-cooldown-warning"
								className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300"
							>
								Cooldown active — {cooldownLabel(cooldownEndsAt)}
							</p>
						)}

						{/* Accrued rewards chip + claim */}
						<div className="mb-5 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
							<div>
								<p className="mb-0.5 text-xs text-white/50">Accrued rewards</p>
								<p
									data-testid="staking-accrued-rewards"
									className="font-jakarta text-sm font-semibold text-emerald-400"
								>
									{formatXlm(accruedRewards)}
								</p>
							</div>
							<Button
								size="sm"
								data-testid="staking-claim-button"
								disabled={accruedRewards <= 0 || isClaiming}
								onClick={() => claimRewards()}
							>
								{isClaiming ? 'Claiming…' : 'Claim'}
							</Button>
						</div>

						{/* Stake / Unstake actions */}
						<div className="flex gap-3">
							<Button
								variant="outline"
								className="flex-1"
								data-testid="staking-stake-button"
								disabled={availableBalance <= 0 || isStaking}
								onClick={() => setShowStakeModal(true)}
							>
								Stake
							</Button>
							<Button
								variant="outline"
								className="flex-1"
								data-testid="staking-unstake-button"
								disabled={stakedAmount <= 0 || isUnstaking}
								onClick={() => setShowUnstakeModal(true)}
							>
								Unstake
							</Button>
						</div>
					</>
				)}
			</section>

			{showStakeModal && currentRate != null && (
				<StakeModal
					currentRate={currentRate}
					maxAmount={availableBalance}
					isStaking={isStaking}
					onStake={stake}
					onClose={() => setShowStakeModal(false)}
				/>
			)}

			{showUnstakeModal && (
				<UnstakeModal
					maxAmount={stakedAmount}
					cooldownSeconds={cooldownSeconds}
					isUnstaking={isUnstaking}
					onUnstake={unstake}
					onClose={() => setShowUnstakeModal(false)}
				/>
			)}
		</>
	);
}
