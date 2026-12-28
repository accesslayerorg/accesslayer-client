import CreatorMetadataForm from '@/components/common/CreatorMetadataForm';
import AuctionSetupPanel from '@/components/auction/AuctionSetupPanel';
import WhitelistManagementPanel from '@/components/admin/WhitelistManagementPanel';
import TransferRestrictionPanel from '@/components/admin/TransferRestrictionPanel';
import FundRewardPoolForm from '@/components/creator/FundRewardPoolForm';
import {
	useCancelAuctionMutation,
	useConfigureAuctionMutation,
	useUpdateMetadataMutation,
} from '@/hooks/useCreatorContractActions';
import { useCreatorWhitelist } from '@/hooks/useCreatorWhitelist';
import { useUpdateCreatorProfile } from '@/hooks/useUpdateCreatorProfile';
import DashboardCard from './DashboardCard';
import { DASHBOARD_CARD_CLASS } from './dashboardConstants';
import type { DashboardSectionProps } from './types';

/**
 * Settings: profile, early access, auction, whitelist and staking pool
 * (#1611).
 */
export default function SettingsProfileSections({
	keyId: id,
	creator,
	address,
	isKeyCreator,
}: DashboardSectionProps) {
	const metadataMutation = useUpdateMetadataMutation(id);
	const configureAuction = useConfigureAuctionMutation(id);
	const cancelAuction = useCancelAuctionMutation(id);
	const updateCreatorProfile = useUpdateCreatorProfile();
	const whitelist = useCreatorWhitelist(id, creator);

	return (
		<>
			<DashboardCard
				title="Edit Profile"
				description="Update the display name, bio and avatar stored with your key."
				testId="edit-profile-section"
			>
				<CreatorMetadataForm
					initialName={creator.name ?? creator.title ?? ''}
					initialBio={creator.bio ?? creator.description ?? ''}
					initialAvatarUri={creator.avatarUri ?? creator.thumbnail ?? ''}
					isSubmitting={metadataMutation.isPending}
					onSubmit={change => metadataMutation.mutate(change)}
				/>
			</DashboardCard>

			<DashboardCard
				title="Early access"
				description="Limit purchases to whitelisted wallets until public launch."
				descriptionClassName="mb-5"
				testId="early-access-section"
			>
				<label className="flex max-w-md items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3">
					<span>
						<span className="block text-sm font-semibold text-white">
							Enable early access
						</span>

						<span className="mt-1 block text-xs text-white/50">
							{creator.earlyAccessEnabled
								? 'Only whitelisted wallets can buy during early access.'
								: 'All connected wallets can buy this key.'}
						</span>
					</span>

					<input
						type="checkbox"
						checked={creator.earlyAccessEnabled ?? false}
						disabled={updateCreatorProfile.isPending}
						aria-label="Enable early access"
						className="size-5 shrink-0 accent-amber-400"
						onChange={event =>
							updateCreatorProfile.mutate({
								creatorId: id,
								data: {
									earlyAccessEnabled: event.currentTarget.checked,
								},
							})
						}
					/>
				</label>

				{creator.publicLaunchDate && (
					<p className="mt-4 text-xs text-white/55">
						Public launch:{' '}
						<time dateTime={creator.publicLaunchDate}>
							{new Date(creator.publicLaunchDate).toLocaleString()}
						</time>
					</p>
				)}
			</DashboardCard>

			<DashboardCard
				title="Auction Setup"
				description="Set a fixed auction price and supply allocation before your key goes live."
				testId="auction-setup-section"
			>
				<AuctionSetupPanel
					auctionPrice={creator.auctionPrice}
					auctionSupply={creator.auctionSupply}
					auctionSold={creator.auctionSold}
					isSubmitting={
						configureAuction.isPending || cancelAuction.isPending
					}
					onConfigure={input => configureAuction.mutate(input)}
					onCancel={() => cancelAuction.mutate()}
				/>
			</DashboardCard>

			{isKeyCreator && (
				<section
					className={DASHBOARD_CARD_CLASS}
					id="transfer-restrictions-section"
					data-testid="transfer-restrictions-section"
				>
					<TransferRestrictionPanel
						creatorId={id}
						allowlist={whitelist.entries}
						allowlistEnabled={whitelist.allowlistEnabled}
						transferLockSeconds={whitelist.transferLockSeconds}
						onAddAddresses={whitelist.addAddresses}
						onRemoveAddress={whitelist.removeAddress}
						onSaveTransferLock={whitelist.updateTransferLockSeconds}
						isSubmitting={
							whitelist.isAdding ||
							whitelist.isRemoving ||
							whitelist.isUpdatingTransferLock
						}
					/>
				</section>
			)}

			{isKeyCreator && (
				<section
					className={DASHBOARD_CARD_CLASS}
					id="whitelist-section"
					data-testid="whitelist-section"
				>
					<WhitelistManagementPanel
						creatorId={id}
						ownerAddress={creator.instructorId}
						connectedAddress={address}
						isWhitelistEnabled={whitelist.isWhitelistEnabled}
						whitelist={whitelist.entries}
						onAddAddresses={whitelist.addAddresses}
						onRemoveAddress={whitelist.removeAddress}
						onDisableWhitelist={whitelist.disableWhitelist}
						onSetWhitelistMode={whitelist.setWhitelistMode}
						isSubmitting={
							whitelist.isAdding ||
							whitelist.isRemoving ||
							whitelist.isDisabling
						}
					/>
				</section>
			)}

			{/* Staking reward pool funding — the target of the "Fund staking pool"
			    onboarding step (#1248), creator wallets only */}
			{isKeyCreator && (
				<div id="staking-pool-section" data-testid="staking-pool-section">
					<FundRewardPoolForm keyId={id} />
				</div>
			)}
		</>
	);
}
