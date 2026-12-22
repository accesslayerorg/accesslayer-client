/**
 * Registry of features that still run on stub or simulated data (#1559).
 *
 * Every screen and dialog backed by one of these features shows a
 * `DemoDataBadge` or `DemoDataBanner`, and every action of a feature with
 * `movesFunds: true` stays disabled outside demo mode (`VITE_DEMO_MODE`).
 *
 * When a feature is connected to its real API or contract, delete its entry
 * here. The badges, banners and fund-action guards that name it look it up in
 * this registry, so they turn off with that one deletion. See
 * `docs/demo-data.md`.
 */
export interface DemoDataFeature {
	/** Short user-facing name, shown in banners and badge tooltips. */
	label: string;
	/** One user-facing sentence on what is invented or simulated. */
	description: string;
	/**
	 * True when the feature's simulated actions would move funds or keys if
	 * they were real. Outside demo mode those actions stay disabled.
	 */
	movesFunds: boolean;
	/**
	 * Contract calls that the shared simulated submit helpers fake for this
	 * feature. The helpers look the call up here before running it.
	 */
	simulatedCalls?: readonly string[];
	/** Where the stub lives, for whoever connects the feature. */
	stubbedIn: readonly string[];
}

/**
 * Feature ids are plain strings on purpose: removing an entry must not break
 * the components that still name it, so they simply stop showing a badge.
 */
export type DemoDataFeatureId = string;

export type DemoDataRegistry = Readonly<
	Record<DemoDataFeatureId, DemoDataFeature>
>;

/** Banner line shown when a listed feature moves funds and demo mode is off. */
export const DEMO_DATA_ACTIONS_DISABLED_COPY =
	'Actions that would move funds are disabled until these features are connected.';

/** Banner line shown when a listed feature moves funds and demo mode is on. */
export const DEMO_DATA_DEMO_MODE_COPY =
	'Demo mode is on: simulated actions run in this browser only and nothing is sent to the network.';

export const DEMO_DATA_REGISTRY: DemoDataRegistry = {
	'key-trading': {
		label: 'Key trading',
		description:
			'Buy and sell orders are simulated in this browser and are not sent to the network.',
		movesFunds: true,
		stubbedIn: [
			'src/hooks/useWallet.ts (useTradeMutation)',
			'src/components/common/CreatorCard.tsx (quick buy)',
		],
	},
	'batch-trading': {
		label: 'Batch trading',
		description:
			'Orders placed from the trade basket are simulated and are not sent to the network.',
		movesFunds: true,
		simulatedCalls: ['batch_swap'],
		stubbedIn: [
			'src/hooks/useWallet.ts (useBatchTradeMutation)',
			'src/hooks/useBatchSwap.ts',
		],
	},
	'key-transfers': {
		label: 'Key transfers',
		description:
			'Batch transfers and self-freezes are simulated and are not sent to the network.',
		movesFunds: true,
		simulatedCalls: ['batch_transfer', 'self_freeze', 'self_unfreeze'],
		stubbedIn: ['src/hooks/useWallet.ts (submitWalletContractCall)'],
	},
	'key-staking': {
		label: 'Key staking',
		description:
			'Staking, unstaking, reward claims and the approval step are simulated and are not sent to the network.',
		movesFunds: true,
		simulatedCalls: ['stake_keys', 'unstake_keys', 'claim_staking_rewards'],
		stubbedIn: [
			'src/hooks/useStakingDashboard.ts',
			'src/hooks/useWallet.ts (useClaimStakeMutation)',
			'src/hooks/useAllowanceStore.ts',
		],
	},
	'holding-caps': {
		label: 'Holding caps',
		description:
			'Holding caps are sample values and are not read from the contract.',
		movesFunds: false,
		stubbedIn: ['src/hooks/useHoldingCapStore.ts'],
	},
	'contract-pause-status': {
		label: 'Contract pause status',
		description:
			'The contract pause check is simulated and always reports trading as live.',
		movesFunds: false,
		stubbedIn: ['src/hooks/useContractPausedStore.ts'],
	},
	'key-buybacks': {
		label: 'Key buybacks',
		description:
			'Selling keys back to the contract is simulated and is not sent to the network.',
		movesFunds: true,
		simulatedCalls: ['buyback_keys'],
		stubbedIn: ['src/hooks/useKeyBuyback.ts (submitContractCall)'],
	},
	'portfolio-rebalance': {
		label: 'Portfolio rebalancing',
		description:
			'Rebalance swaps are simulated and are not sent to the network.',
		movesFunds: true,
		simulatedCalls: ['execute_rebalance'],
		stubbedIn: ['src/hooks/useRebalance.ts'],
	},
	'milestone-rewards': {
		label: 'Milestone rewards',
		description:
			'Milestone payouts are sample amounts, and claims are simulated.',
		movesFunds: true,
		simulatedCalls: ['claim_milestone_reward'],
		stubbedIn: ['src/hooks/useMilestoneRewards.ts'],
	},
	'protocol-revenue': {
		label: 'Protocol revenue claims',
		description:
			'Revenue claims are simulated, and the claim history is kept in this browser.',
		movesFunds: true,
		stubbedIn: ['src/hooks/useProtocolRevenue.ts'],
	},
	'referral-rewards': {
		label: 'Referral rewards',
		description:
			'Referral reward claims are simulated and are not sent to the network.',
		movesFunds: true,
		stubbedIn: ['src/hooks/useReferrals.ts (submitReferralClaim)'],
	},
	'atomic-swaps': {
		label: 'Atomic swaps',
		description:
			'Swap proposals are stored in this browser, and accepted swaps are simulated.',
		movesFunds: true,
		stubbedIn: ['src/services/atomicSwap.service.ts'],
	},
	'key-bundles': {
		label: 'Key bundles',
		description:
			'Bundles are sample listings, and bundle purchases and changes are simulated.',
		movesFunds: true,
		simulatedCalls: ['bundle_buy', 'create_bundle', 'cancel_bundle'],
		stubbedIn: [
			'src/services/bundle.service.ts',
			'src/hooks/useBundleBuy.ts',
			'src/hooks/useBundles.ts',
		],
	},
	'escape-hatch': {
		label: 'Emergency redemption',
		description:
			'The escape status is set in this browser, and redemptions are simulated.',
		movesFunds: true,
		stubbedIn: ['src/services/escapeContract.service.ts'],
	},
	'earnings-streams': {
		label: 'Earnings streams',
		description: 'Streams are sample data, and withdrawals are simulated.',
		movesFunds: true,
		stubbedIn: ['src/services/creatorStreamContract.service.ts'],
	},
	ragequit: {
		label: 'Ragequit exits',
		description:
			'The exit window and payout are sample values, and exits are simulated.',
		movesFunds: true,
		stubbedIn: ['src/services/ragequit.service.ts'],
	},
	'dca-plans': {
		label: 'Recurring buy plans',
		description:
			'Plans are stored in this browser, start with sample plans, and scheduled buys are not sent to the network.',
		movesFunds: true,
		stubbedIn: ['src/services/dca.service.ts'],
	},
	'key-dividends': {
		label: 'Key dividends',
		description:
			'Dividend declarations are simulated and are not sent to the network.',
		movesFunds: true,
		simulatedCalls: ['declare_dividend'],
		stubbedIn: ['src/services/keyDividend.service.ts'],
	},
	'creator-revenue': {
		label: 'Creator revenue',
		description:
			'Revenue figures fall back to sample data, and revenue distributions and claims are simulated.',
		movesFunds: true,
		simulatedCalls: ['distribute_revenue', 'claim_revenue_share'],
		stubbedIn: [
			'src/services/creatorRevenue.service.ts',
			'src/services/revenueShare.service.ts',
		],
	},
	'creator-tips': {
		label: 'Tips',
		description:
			'Tips are simulated and are not sent to the network.',
		movesFunds: true,
		simulatedCalls: ['send_tip'],
		stubbedIn: ['src/services/tip.service.ts', 'src/hooks/useTips.ts'],
	},
	'auction-bids': {
		label: 'Auction bids',
		description:
			'Auction, launch and spotlight bids are simulated and are not sent to the network.',
		movesFunds: true,
		simulatedCalls: [
			'place_bid',
			'commit_launch_order',
			'reveal_launch_order',
			'place_spotlight_bid',
		],
		stubbedIn: ['src/hooks/useCreatorContractActions.ts'],
	},
	'vesting-claims': {
		label: 'Vesting claims',
		description:
			'Claims of vested tokens are simulated and are not sent to the network.',
		movesFunds: true,
		simulatedCalls: ['claim_vested_tokens'],
		stubbedIn: ['src/hooks/useCreatorContractActions.ts'],
	},
	'performance-bonds': {
		label: 'Performance bonds',
		description:
			'Bond deposits are simulated and are not sent to the network.',
		movesFunds: true,
		simulatedCalls: ['deposit_performance_bond'],
		stubbedIn: ['src/hooks/useCreatorContractActions.ts'],
	},
	'creator-key-settings': {
		label: 'Creator key settings',
		description:
			'Changes to key settings, auctions, gates and announcements are simulated and are not sent to the network.',
		movesFunds: false,
		simulatedCalls: [
			'update_metadata',
			'configure_auction',
			'cancel_auction',
			'post_announcement',
			'set_launch_penalty',
			'set_max_buy_quantity',
			'set_buy_cooldown',
			'set_quorum_bps',
			'configure_graduated_curve',
			'deprecate_key',
			'execute_curve_migration',
			'set_gate',
		],
		stubbedIn: [
			'src/hooks/useCreatorContractActions.ts',
			'src/services/contentGate.service.ts',
		],
	},
	'key-ratings': {
		label: 'Key ratings',
		description: 'Ratings are simulated and are not sent to the network.',
		movesFunds: false,
		simulatedCalls: ['submit_rating'],
		stubbedIn: ['src/hooks/useKeyRatings.ts'],
	},
	'social-recovery': {
		label: 'Social recovery',
		description:
			'Guardians and recovery requests are stored in this browser only and are not sent to the network.',
		movesFunds: false,
		stubbedIn: ['src/hooks/useSocialRecovery.ts'],
	},
	'profile-sample-data': {
		label: 'Sample profile',
		description:
			'The profile name is a sample profile, the referral link picker lists sample keys, and without a connected wallet the page shows a sample wallet.',
		movesFunds: false,
		stubbedIn: ['src/pages/ProfilePage.tsx', 'src/hooks/useProfileStore.ts'],
	},
	'wallet-badges': {
		label: 'Soulbound badges',
		description:
			'Badges come from a sample set kept in this browser, not from the badge contract.',
		movesFunds: false,
		stubbedIn: ['src/services/badgeContract.service.ts'],
	},
	'subscription-expiry': {
		label: 'Subscription expiry',
		description:
			'The access expiry date is estimated in this browser, not read from the contract.',
		movesFunds: false,
		stubbedIn: ['src/components/common/SubscriptionAccessGate.tsx'],
	},
};
