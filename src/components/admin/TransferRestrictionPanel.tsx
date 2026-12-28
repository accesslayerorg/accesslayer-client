import React, { useEffect, useState } from 'react';
import { Check, Plus, ShieldAlert, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
	formatWhitelistDate,
	isValidStellarAddress,
	truncateAddress,
} from '@/utils/whitelist.utils';
import { runAsyncTask } from '@/utils/async.utils';
import { creatorKeysContractService } from '@/services/creatorKeysContract.service';
import type { WhitelistEntry } from '@/services/creatorWhitelist.service';

export interface TransferRestrictionPanelProps {
	creatorId: string;
	/** Current wallets on the transfer allowlist. */
	allowlist: WhitelistEntry[];
	/** Whether the transfer allowlist is enabled. */
	allowlistEnabled?: boolean;
	/** Configured transfer lock duration in seconds. */
	transferLockSeconds?: number;
	onAddAddresses: (addresses: string[]) => Promise<unknown> | void;
	onRemoveAddress: (address: string) => Promise<unknown> | void;
	onSaveTransferLock: (seconds: number) => Promise<unknown> | void;
	isSubmitting?: boolean;
	className?: string;
}

const fieldClass =
	'w-full rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-white/30 outline-none transition-colors focus:border-amber-400/40 focus:ring-[3px] focus:ring-amber-400/20 disabled:opacity-50 font-mono text-xs';

/**
 * Creator admin panel section for transfer restrictions (#1674):
 * manages the transfer allowlist and the transfer lock duration.
 */
export const TransferRestrictionPanel: React.FC<
	TransferRestrictionPanelProps
> = ({
	creatorId,
	allowlist,
	allowlistEnabled = false,
	transferLockSeconds = 0,
	onAddAddresses,
	onRemoveAddress,
	onSaveTransferLock,
	isSubmitting = false,
	className,
}) => {
	const [addressInput, setAddressInput] = useState('');
	const [addressError, setAddressError] = useState<string | null>(null);
	const [walletToAdd, setWalletToAdd] = useState<string | null>(null);
	const [walletToRemove, setWalletToRemove] = useState<string | null>(null);

	const [lockInput, setLockInput] = useState(String(transferLockSeconds));
	const [lockError, setLockError] = useState<string | null>(null);

	useEffect(() => {
		setLockInput(String(transferLockSeconds));
	}, [transferLockSeconds]);

	const handleAddressSubmit = (event: React.FormEvent) => {
		event.preventDefault();
		const trimmed = addressInput.trim();

		if (!trimmed) {
			setAddressError('Please enter a Stellar wallet address');
			return;
		}

		if (!isValidStellarAddress(trimmed)) {
			setAddressError(
				'Invalid Stellar address format. Must be a 56-character address starting with G.'
			);
			return;
		}

		const isDuplicate = allowlist.some(
			entry => entry.walletAddress.toUpperCase() === trimmed.toUpperCase()
		);
		if (isDuplicate) {
			setAddressError('Wallet address is already on the transfer allowlist');
			return;
		}

		setAddressError(null);
		setWalletToAdd(trimmed);
	};

	const handleConfirmAdd = async () => {
		if (!walletToAdd) return;
		await creatorKeysContractService.add_to_whitelist({
			creatorId,
			address: walletToAdd,
			addresses: [walletToAdd],
		});
		await onAddAddresses([walletToAdd]);
		setAddressInput('');
		setWalletToAdd(null);
	};

	const handleConfirmRemove = async () => {
		if (!walletToRemove) return;
		await creatorKeysContractService.remove_from_whitelist({
			creatorId,
			address: walletToRemove,
		});
		await onRemoveAddress(walletToRemove);
		setWalletToRemove(null);
	};

	const handleSaveLock = async (event: React.FormEvent) => {
		event.preventDefault();
		const trimmed = lockInput.trim();
		if (trimmed === '' || !/^\d+$/.test(trimmed)) {
			setLockError('Enter a whole number of seconds (0 or greater)');
			return;
		}

		const seconds = Number(trimmed);
		if (!Number.isSafeInteger(seconds) || seconds < 0) {
			setLockError('Enter a whole number of seconds (0 or greater)');
			return;
		}

		setLockError(null);
		await creatorKeysContractService.set_transfer_lock({
			creatorId,
			transferLockSeconds: seconds,
		});
		await onSaveTransferLock(seconds);
	};

	return (
		<div
			className={cn('space-y-8', className)}
			data-testid="transfer-restriction-panel"
		>
			{/* Transfer Allowlist */}
			<section
				className="space-y-4"
				aria-labelledby="transfer-allowlist-heading"
				data-testid="transfer-allowlist-section"
			>
				<div className="flex flex-col gap-1 border-b border-white/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h2
							id="transfer-allowlist-heading"
							className="flex items-center gap-2 font-grotesque text-xl font-black tracking-tight text-white"
						>
							<ShieldAlert
								className="size-5 text-rose-400"
								aria-hidden="true"
							/>
							Transfer Allowlist
						</h2>
						<p className="mt-1 text-sm text-white/50">
							Approve the wallets that may receive or send this key while
							transfers are restricted.
						</p>
					</div>
					<span
						data-testid="transfer-allowlist-status"
						className={cn(
							'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider',
							allowlistEnabled
								? 'border border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
								: 'border border-white/15 bg-white/5 text-white/50'
						)}
					>
						{allowlistEnabled ? 'Enabled' : 'Disabled'}
					</span>
				</div>

				<form
					onSubmit={handleAddressSubmit}
					noValidate
					data-testid="transfer-allowlist-add-form"
					className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.02] p-5"
				>
					<label
						htmlFor="transfer-allowlist-address-input"
						className="text-xs font-medium text-white/70"
					>
						Add Approved Wallet
					</label>
					<div className="flex flex-col gap-2 sm:flex-row">
						<input
							id="transfer-allowlist-address-input"
							data-testid="transfer-allowlist-address-input"
							type="text"
							value={addressInput}
							onChange={event => {
								setAddressInput(event.target.value);
								if (addressError) setAddressError(null);
							}}
							placeholder="GBZXN7PIRZGNMHGA72W2DISDGFICRHDEG644GQNDYAWXCVFD3FYMVWAC"
							className={fieldClass}
							disabled={isSubmitting}
						/>
						<Button
							type="submit"
							data-testid="transfer-allowlist-add-button"
							disabled={isSubmitting || !addressInput.trim()}
							className="shrink-0 rounded-xl font-bold"
						>
							<Plus className="mr-1.5 size-4" aria-hidden="true" />
							Add Wallet
						</Button>
					</div>
					{addressError && (
						<p
							role="alert"
							data-testid="transfer-allowlist-address-error"
							className="text-xs text-rose-400"
						>
							{addressError}
						</p>
					)}
				</form>

				<div className="space-y-3">
					<div className="flex items-center gap-2">
						<Users className="size-4 text-white/50" aria-hidden="true" />
						<h3 className="text-xs font-bold uppercase tracking-[0.18em] text-white/60">
							Approved Wallets ({allowlist.length})
						</h3>
					</div>

					{allowlist.length === 0 ? (
						<div
							data-testid="transfer-allowlist-empty-state"
							className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center"
						>
							<p className="text-sm text-white/50">
								No approved wallets on the transfer allowlist yet.
							</p>
						</div>
					) : (
						<div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
							<table
								data-testid="transfer-allowlist-table"
								className="w-full text-left text-sm"
							>
								<thead>
									<tr className="border-b border-white/10 text-[0.65rem] font-bold uppercase tracking-[0.2em] text-white/40">
										<th className="px-5 py-3">Wallet Address</th>
										<th className="px-5 py-3">Date Added</th>
										<th className="px-5 py-3 text-right">Actions</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-white/5">
									{allowlist.map(entry => (
										<tr
											key={entry.walletAddress}
											data-testid={`transfer-allowlist-row-${entry.walletAddress}`}
											className="transition-colors hover:bg-white/[0.02]"
										>
											<td className="px-5 py-3 font-mono text-xs text-white">
												<span
													data-testid="transfer-allowlist-wallet-address"
													title={entry.walletAddress}
												>
													{truncateAddress(
														entry.walletAddress,
														10,
														8
													)}
												</span>
											</td>
											<td
												data-testid="transfer-allowlist-date-added"
												className="px-5 py-3 text-xs text-white/60"
											>
												{formatWhitelistDate(entry.addedAt)}
											</td>
											<td className="px-5 py-3 text-right">
												<Button
													type="button"
													variant="ghost"
													size="sm"
													data-testid={`transfer-allowlist-remove-${entry.walletAddress}`}
													aria-label={`Remove wallet ${entry.walletAddress} from transfer allowlist`}
													onClick={() =>
														setWalletToRemove(entry.walletAddress)
													}
													disabled={isSubmitting}
													className="h-8 rounded-lg px-2 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
												>
													<Trash2
														className="mr-1 size-3.5"
														aria-hidden="true"
													/>
													Remove
												</Button>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</div>
			</section>

			{/* Transfer Lock */}
			<section
				className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.02] p-5"
				aria-labelledby="transfer-lock-heading"
				data-testid="transfer-lock-section"
			>
				<div>
					<h2
						id="transfer-lock-heading"
						className="font-grotesque text-xl font-black tracking-tight text-white"
					>
						Transfer Lock
					</h2>
					<p className="mt-1 text-sm text-white/50">
						Set the minimum time a key must be held before it can be
						transferred. Use 0 to disable the lock.
					</p>
				</div>

				<form
					onSubmit={event =>
						runAsyncTask(
							() => handleSaveLock(event),
							'Failed to save transfer lock duration'
						)
					}
					noValidate
					className="space-y-3"
				>
					<div className="space-y-1.5">
						<label
							htmlFor="transfer-lock-input"
							className="text-xs font-medium text-white/70"
						>
							Lock Duration (seconds)
						</label>
						<div className="flex flex-col gap-2 sm:flex-row">
							<input
								id="transfer-lock-input"
								data-testid="transfer-lock-input"
								type="number"
								min={0}
								step={1}
								value={lockInput}
								onChange={event => {
									setLockInput(event.target.value);
									if (lockError) setLockError(null);
								}}
								className={fieldClass}
								disabled={isSubmitting}
							/>
							<Button
								type="submit"
								data-testid="save-transfer-lock-btn"
								disabled={isSubmitting}
								className="shrink-0 rounded-xl font-bold"
							>
								<Check className="mr-1.5 size-4" aria-hidden="true" />
								Save Transfer Lock
							</Button>
						</div>
						{lockError && (
							<p
								role="alert"
								data-testid="transfer-lock-error"
								className="text-xs text-rose-400"
							>
								{lockError}
							</p>
						)}
					</div>
				</form>
			</section>

			{/* Add Wallet Confirmation */}
			<Dialog
				open={Boolean(walletToAdd)}
				onOpenChange={open => !open && setWalletToAdd(null)}
			>
				<DialogContent
					data-testid="add-transfer-wallet-modal"
					className="border-white/10 bg-[#091528] text-white sm:max-w-md"
				>
					<DialogHeader>
						<DialogTitle>Add Wallet to Transfer Allowlist</DialogTitle>
						<DialogDescription className="text-white/60">
							Approve this wallet to transfer this key while restrictions
							are active.
						</DialogDescription>
					</DialogHeader>

					{walletToAdd && (
						<div className="break-all rounded-xl border border-white/10 bg-white/[0.03] p-3 font-mono text-xs text-amber-300">
							{walletToAdd}
						</div>
					)}

					<DialogFooter className="gap-2 sm:gap-0">
						<Button
							type="button"
							variant="outline"
							data-testid="cancel-add-transfer-wallet-btn"
							onClick={() => setWalletToAdd(null)}
						>
							Cancel
						</Button>
						<Button
							type="button"
							data-testid="confirm-add-transfer-wallet-btn"
							onClick={() =>
								runAsyncTask(
									() => handleConfirmAdd(),
									'Failed to add wallet to transfer allowlist'
								)
							}
							disabled={isSubmitting}
						>
							Add Wallet
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Remove Wallet Confirmation */}
			<Dialog
				open={Boolean(walletToRemove)}
				onOpenChange={open => !open && setWalletToRemove(null)}
			>
				<DialogContent
					data-testid="remove-transfer-wallet-modal"
					className="border-white/10 bg-[#091528] text-white sm:max-w-md"
				>
					<DialogHeader>
						<DialogTitle>
							Remove Wallet from Transfer Allowlist
						</DialogTitle>
						<DialogDescription className="text-white/60">
							Remove this wallet from the approved transfer allowlist?
							This takes effect immediately.
						</DialogDescription>
					</DialogHeader>

					{walletToRemove && (
						<div className="break-all rounded-xl border border-white/10 bg-white/[0.03] p-3 font-mono text-xs text-amber-300">
							{walletToRemove}
						</div>
					)}

					<DialogFooter className="gap-2 sm:gap-0">
						<Button
							type="button"
							variant="outline"
							data-testid="cancel-remove-transfer-wallet-btn"
							onClick={() => setWalletToRemove(null)}
						>
							Cancel
						</Button>
						<Button
							type="button"
							variant="destructive"
							data-testid="confirm-remove-transfer-wallet-btn"
							onClick={() =>
								runAsyncTask(
									() => handleConfirmRemove(),
									'Failed to remove wallet from transfer allowlist'
								)
							}
							disabled={isSubmitting}
						>
							Remove Wallet
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
};

export default TransferRestrictionPanel;
