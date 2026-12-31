import { useMemo, useState } from 'react';
import {
	Loader2,
	Plus,
	Shield,
	ShieldAlert,
	Trash2,
	UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import InlineValidationMessage from '@/components/common/InlineValidationMessage';
import Skeleton from '@/components/ui/skeleton';
import { useKeyRoles } from '@/hooks/useKeyRoles';
import {
	KEY_ACL_ROLES,
	KEY_ACL_ROLE_LABELS,
	type KeyAclRole,
	type KeyRoleHolder,
} from '@/services/keyRoles.service';
import { isValidStellarAddress } from '@/utils/coCreator.utils';
import { isOwnWallet } from '@/utils/isOwnWallet';

export interface KeyRolesPanelProps {
	keyId: string;
	creatorWallet?: string | null;
	keyTitle?: string;
}

function formatGrantDate(value: string): string {
	const parsed = new Date(value);
	if (Number.isNaN(parsed.getTime())) return value;
	return parsed.toLocaleDateString(undefined, {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
	});
}

export default function KeyRolesPanel({
	keyId,
	creatorWallet = null,
	keyTitle,
}: KeyRolesPanelProps) {
	const {
		roles,
		isLoading,
		isError,
		refetch,
		grantRole,
		isGranting,
		revokeRole,
		isRevoking,
	} = useKeyRoles({ keyId, creatorWallet });

	const [activeRoleTab, setActiveRoleTab] = useState<KeyAclRole>('MODERATOR');

	// Grant Role modal state
	const [grantModalOpen, setGrantModalOpen] = useState(false);
	const [walletInput, setWalletInput] = useState('');
	const [selectedRole, setSelectedRole] = useState<KeyAclRole>('MODERATOR');
	const [showWalletError, setShowWalletError] = useState(false);

	// Revoke Role confirmation dialog state
	const [pendingRevoke, setPendingRevoke] = useState<KeyRoleHolder | null>(
		null
	);

	const holdersByRole = useMemo(() => {
		const grouped: Record<KeyAclRole, KeyRoleHolder[]> = {
			MODERATOR: [],
			DISTRIBUTOR: [],
			ANALYST: [],
		};
		for (const entry of roles) {
			if (
				entry.role === 'MODERATOR' ||
				entry.role === 'DISTRIBUTOR' ||
				entry.role === 'ANALYST'
			) {
				grouped[entry.role].push(entry);
			}
		}
		return grouped;
	}, [roles]);

	const trimmedWallet = walletInput.trim();
	const walletValidationError = useMemo(() => {
		if (!trimmedWallet) {
			return 'Wallet address is required.';
		}
		if (!isValidStellarAddress(trimmedWallet)) {
			return 'Enter a valid Stellar wallet address (G... 56 characters).';
		}
		const alreadyHasRole = holdersByRole[selectedRole].some(
			holder => holder.wallet.toLowerCase() === trimmedWallet.toLowerCase()
		);
		if (alreadyHasRole) {
			return `This wallet already holds the ${KEY_ACL_ROLE_LABELS[selectedRole]} role.`;
		}
		return null;
	}, [holdersByRole, selectedRole, trimmedWallet]);

	const openGrantModal = () => {
		setSelectedRole(activeRoleTab);
		setWalletInput('');
		setShowWalletError(false);
		setGrantModalOpen(true);
	};

	const handleConfirmGrant = async () => {
		if (walletValidationError) {
			setShowWalletError(true);
			return;
		}
		try {
			await grantRole({ wallet: trimmedWallet, role: selectedRole });
			setGrantModalOpen(false);
			setWalletInput('');
			setShowWalletError(false);
			setActiveRoleTab(selectedRole);
		} catch {
			// Toast handled in useKeyRoles
		}
	};

	const handleConfirmRevoke = async () => {
		if (!pendingRevoke) return;
		try {
			await revokeRole({
				wallet: pendingRevoke.wallet,
				role: pendingRevoke.role,
			});
			setPendingRevoke(null);
		} catch {
			// Toast handled in useKeyRoles
		}
	};

	return (
		<section
			className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 shadow-2xl backdrop-blur-md md:p-8"
			data-testid="key-roles-panel"
		>
			<div className="mb-6 flex flex-wrap items-start justify-between gap-4">
				<div>
					<h2 className="font-grotesque text-xl font-black tracking-tight text-white">
						Access Control Roles
					</h2>
					<p className="mt-1 text-sm text-white/50">
						Grant and revoke Moderator, Distributor, and Analyst
						permissions
						{keyTitle ? ` for ${keyTitle}` : ''}.
					</p>
				</div>

				<Button
					type="button"
					onClick={openGrantModal}
					data-testid="open-grant-role-modal"
					className="bg-amber-400 text-slate-950 hover:bg-amber-300 font-semibold"
				>
					<Plus className="mr-1.5 h-4 w-4" />
					Grant Role
				</Button>
			</div>

			{isError ? (
				<div
					role="alert"
					data-testid="key-roles-error"
					className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
				>
					<span className="flex items-center gap-2">
						<ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
						Failed to load role holders.
					</span>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => {
							void refetch();
						}}
					>
						Retry
					</Button>
				</div>
			) : (
				<Tabs
					value={activeRoleTab}
					onValueChange={val => setActiveRoleTab(val as KeyAclRole)}
				>
					<TabsList
						className="mb-6 grid w-full grid-cols-3 bg-white/5 p-1"
						aria-label="ACL role categories"
					>
						{KEY_ACL_ROLES.map(role => (
							<TabsTrigger
								key={role}
								value={role}
								data-testid={`role-tab-${role}`}
								className="data-[state=active]:bg-amber-400 data-[state=active]:text-slate-950 font-semibold"
							>
								<span>{KEY_ACL_ROLE_LABELS[role]}</span>
								<span className="ml-2 rounded-full bg-black/20 px-2 py-0.5 text-xs tabular-nums">
									{holdersByRole[role].length}
								</span>
							</TabsTrigger>
						))}
					</TabsList>

					{KEY_ACL_ROLES.map(role => {
						const roleHolders = holdersByRole[role];
						return (
							<TabsContent
								key={role}
								value={role}
								data-testid={`role-panel-${role}`}
							>
								{isLoading ? (
									<div
										className="space-y-3"
										data-testid="key-roles-loading"
									>
										<Skeleton className="h-14 w-full rounded-xl" />
										<Skeleton className="h-14 w-full rounded-xl" />
									</div>
								) : roleHolders.length === 0 ? (
									<div
										className="rounded-xl border border-dashed border-white/15 bg-white/[0.01] p-8 text-center text-sm text-white/50"
										data-testid={`role-empty-${role}`}
									>
										<Shield className="mx-auto mb-2 h-6 w-6 text-white/30" />
										No wallets currently hold the{' '}
										{KEY_ACL_ROLE_LABELS[role]} role.
									</div>
								) : (
									<ul
										className="space-y-3"
										data-testid={`role-list-${role}`}
									>
										{roleHolders.map(holder => {
											const isCreatorWallet = isOwnWallet(
												holder.wallet,
												creatorWallet
											);
											return (
												<li
													key={`${holder.role}-${holder.wallet}`}
													data-testid={`role-holder-${holder.wallet}`}
													className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
												>
													<div className="min-w-0 space-y-1">
														<div className="flex flex-wrap items-center gap-2">
															<span className="font-mono text-sm font-medium text-white break-all">
																{holder.wallet}
															</span>
															{isCreatorWallet && (
																<span
																	data-testid="creator-role-badge"
																	className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300"
																>
																	<UserCheck className="h-3 w-3" />
																	Creator
																</span>
															)}
														</div>
														<p className="text-xs text-white/50">
															Granted{' '}
															{formatGrantDate(holder.grantedAt)}
														</p>
													</div>

													<Button
														type="button"
														variant="outline"
														size="sm"
														disabled={
															isCreatorWallet || isRevoking
														}
														title={
															isCreatorWallet
																? "Creator's own wallet cannot be revoked from creator role"
																: `Revoke ${KEY_ACL_ROLE_LABELS[role]} role`
														}
														onClick={() =>
															setPendingRevoke(holder)
														}
														data-testid={`revoke-role-${holder.wallet}`}
														className="border-rose-500/30 text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-40"
													>
														<Trash2 className="mr-1.5 h-3.5 w-3.5" />
														Revoke
													</Button>
												</li>
											);
										})}
									</ul>
								)}
							</TabsContent>
						);
					})}
				</Tabs>
			)}

			{/* Grant Role Modal */}
			<Dialog
				open={grantModalOpen}
				onOpenChange={open => !isGranting && setGrantModalOpen(open)}
			>
				<DialogContent
					className="max-w-md border-white/10 bg-[#0b1728] text-white"
					data-testid="grant-role-modal"
				>
					<DialogHeader>
						<DialogTitle>Grant ACL Role</DialogTitle>
						<DialogDescription className="text-white/60">
							Assign a key role to a Stellar wallet address.
						</DialogDescription>
					</DialogHeader>

					<form
						onSubmit={event => {
							event.preventDefault();
							void handleConfirmGrant();
						}}
						className="space-y-4"
					>
						<div className="space-y-2">
							<Label htmlFor="grant-role-wallet">Wallet Address</Label>
							<Input
								id="grant-role-wallet"
								placeholder="G..."
								value={walletInput}
								onChange={event => {
									setWalletInput(event.target.value);
									if (!showWalletError) setShowWalletError(true);
								}}
								data-testid="grant-role-wallet-input"
								className="font-mono text-sm bg-white/5 border-white/15 text-white"
							/>
							{showWalletError && walletValidationError && (
								<div data-testid="grant-role-wallet-error">
									<InlineValidationMessage
										message={walletValidationError}
									/>
								</div>
							)}
						</div>

						<div className="space-y-2">
							<Label htmlFor="grant-role-select">Role</Label>
							<select
								id="grant-role-select"
								value={selectedRole}
								onChange={event =>
									setSelectedRole(event.target.value as KeyAclRole)
								}
								data-testid="grant-role-select"
								className="flex h-9 w-full rounded-md border border-white/15 bg-[#0f1f36] px-3 py-1 text-sm text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400"
							>
								{KEY_ACL_ROLES.map(role => (
									<option key={role} value={role}>
										{KEY_ACL_ROLE_LABELS[role]} ({role})
									</option>
								))}
							</select>
						</div>

						<DialogFooter className="pt-2">
							<Button
								type="button"
								variant="ghost"
								onClick={() => setGrantModalOpen(false)}
								disabled={isGranting}
							>
								Cancel
							</Button>
							<Button
								type="submit"
								disabled={isGranting}
								data-testid="confirm-grant-role-button"
								className="bg-amber-400 text-slate-950 hover:bg-amber-300 font-semibold"
							>
								{isGranting && (
									<Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
								)}
								Confirm Grant Role
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			{/* Revoke Confirmation Dialog */}
			<Dialog
				open={pendingRevoke !== null}
				onOpenChange={open =>
					!open && !isRevoking && setPendingRevoke(null)
				}
			>
				<DialogContent
					className="max-w-md border-white/10 bg-[#0b1728] text-white"
					data-testid="revoke-role-dialog"
				>
					<DialogHeader>
						<DialogTitle>Revoke Role</DialogTitle>
						<DialogDescription className="text-white/60">
							Are you sure you want to revoke{' '}
							<span className="font-semibold text-white">
								{pendingRevoke?.role}
							</span>{' '}
							permissions from{' '}
							<span className="font-mono text-white break-all">
								{pendingRevoke?.wallet}
							</span>
							?
						</DialogDescription>
					</DialogHeader>

					<DialogFooter>
						<Button
							type="button"
							variant="ghost"
							onClick={() => setPendingRevoke(null)}
							disabled={isRevoking}
							data-testid="cancel-revoke-role-button"
						>
							Cancel
						</Button>
						<Button
							type="button"
							variant="destructive"
							onClick={() => {
								void handleConfirmRevoke();
							}}
							disabled={isRevoking}
							data-testid="confirm-revoke-role-button"
						>
							{isRevoking && (
								<Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
							)}
							Confirm Revoke
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</section>
	);
}
