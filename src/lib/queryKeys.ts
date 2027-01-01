/**
 * Centralized React Query key factory.
 *
 * Using factory functions keeps key shapes consistent and makes it
 * trivial to invalidate a whole family of queries (e.g. all creator
 * profile queries with `queryClient.invalidateQueries({ queryKey:
 * queryKeys.creatorProfile.all() })`).
 */

import type { GetCoursesParams } from '@/services/course.service';
import type { VolumeWindow } from '@/services/leaderboard.service';
import type {
	ProtocolTimeRange,
	LeaderboardMetric,
} from '@/services/analytics.service';
import type { KeyHolderLeaderboardMetric } from '@/services/keyLeaderboard.service';
import type { ReferralHoldFilters } from '@/services/adminReferralHolds.service';

export const queryKeys = {
	creatorProfile: {
		all: () => ['creatorProfile'] as const,
		byId: (creatorId: string) => ['creatorProfile', creatorId] as const,
	},
	creators: {
		all: ['creators'] as const,
		prices: () => ['creators', 'prices'] as const,
		list: (params?: GetCoursesParams) =>
			['creators', 'list', params ?? null] as const,
		infiniteList: (params?: Omit<GetCoursesParams, 'page'>) =>
			['creators', 'infiniteList', params ?? null] as const,
		detail: (id: string) => ['creators', 'detail', id] as const,
		onChainMetadata: (creatorId: string) =>
			['creators', creatorId, 'onChainMetadata'] as const,
		priceHistory: (creatorId: string, interval: string) =>
			['creators', creatorId, 'priceHistory', interval] as const,
		holders: (creatorId: string) =>
			['creators', creatorId, 'holders'] as const,
		comments: (creatorId: string) =>
			['creators', creatorId, 'comments'] as const,
		socialFeed: (creatorId: string) =>
			['creators', creatorId, 'social-feed'] as const,
		holderConcentration: (creatorId: string) =>
			['creators', creatorId, 'holder-concentration'] as const,
		holderSnapshots: (creatorId: string, range: string) =>
			['creators', creatorId, 'holder-snapshots', range] as const,
		activity: (creatorId: string) =>
			['creators', creatorId, 'activity'] as const,
		twap: (creatorId: string, window = '24h') =>
			['creators', creatorId, 'twap', window] as const,
		stats: (creatorId: string) => ['creators', creatorId, 'stats'] as const,
		auctionBids: (creatorId: string) =>
			['creators', creatorId, 'auction-bids'] as const,
		circuitBreaker: (creatorId: string) =>
			['creators', creatorId, 'circuit-breaker'] as const,
		tradeLimits: (creatorId: string) =>
			['creators', creatorId, 'trade-limits'] as const,
		spotlightAuction: (creatorId: string) =>
			['creators', creatorId, 'spotlight-auction'] as const,
		spotlightBids: (creatorId: string) =>
			['creators', creatorId, 'spotlight-bids'] as const,
		spotlightBidHistory: (creatorId: string) =>
			['creators', creatorId, 'spotlight-bid-history'] as const,
		announcements: (creatorId: string) =>
			['creators', creatorId, 'announcements'] as const,
		scheduledAnnouncements: (keyId: string) =>
			['creators', keyId, 'scheduled-announcements'] as const,
		tips: (creatorId: string) => ['creators', creatorId, 'tips'] as const,
		uniqueTraders: (creatorId: string) =>
			['creators', creatorId, 'unique-traders'] as const,
		ratings: (creatorId: string) =>
			['creators', creatorId, 'ratings'] as const,
		reserve: (creatorId: string) =>
			['creators', creatorId, 'reserve'] as const,
		curveConfig: (creatorId: string) =>
			['creators', creatorId, 'curve-config'] as const,
		curveMigrations: (creatorId: string) =>
			['creators', creatorId, 'curve-migrations'] as const,
		upgradeProxy: (creatorId: string) =>
			['creators', creatorId, 'upgrade-proxy'] as const,
		curveProposal: (creatorId: string) =>
			['creators', creatorId, 'curve-proposal'] as const,
		buyback: (creatorId: string) =>
			['creators', creatorId, 'buyback'] as const,
		keyConfig: (creatorId: string) =>
			['creators', creatorId, 'key-config'] as const,
		split: (creatorId: string) => ['creators', creatorId, 'split'] as const,
		vesting: (creatorId: string) =>
			['creators', creatorId, 'vesting'] as const,
		vestingClaims: (creatorId: string, wallet: string) =>
			['creators', creatorId, 'vesting', 'claims', wallet] as const,
		oraclePrice: (creatorId: string) =>
			['creators', creatorId, 'oracle-price'] as const,
		related: (keyId: string, limit: number) =>
			['creators', keyId, 'related', limit] as const,
		performanceBond: (creatorId: string) =>
			['creators', creatorId, 'performance-bond'] as const,
		bondStatus: (keyId: string) =>
			['creators', keyId, 'bond-status'] as const,
		keyFlags: (creatorId: string) =>
			['creators', creatorId, 'flags'] as const,
		snapshotHistory: (creatorId: string, range: string) =>
			['creators', creatorId, 'snapshot-history', range] as const,
		reputation: (creatorId: string) =>
			['creators', creatorId, 'reputation'] as const,
		holderReputation: (creatorId: string) =>
			['creators', creatorId, 'holder-reputation'] as const,
		priceFloor: (creatorId: string) =>
			['creators', creatorId, 'price-floor'] as const,
		// Optional wallet scopes the cache per connected wallet (#915); omit it
		// to address every wallet's entry for the key (e.g. invalidation).
		tradeCooldown: (creatorId: string, wallet?: string) =>
			wallet
				? (['creators', creatorId, 'trade-cooldown', wallet] as const)
				: (['creators', creatorId, 'trade-cooldown'] as const),
		// Active fee tier & 24h volume progress (`GET /keys/:id/fee-tier`).
		// Optional wallet scopes user volume contribution; omit to invalidate
		// every wallet's cached entry for the key.
		feeTier: (creatorId: string, wallet?: string) =>
			wallet
				? (['creators', creatorId, 'fee-tier', wallet] as const)
				: (['creators', creatorId, 'fee-tier'] as const),
		// Wallet-scoped lock-up status (#1163); invalidate without the wallet
		// to drop every wallet's entry for the key.
		lockup: (creatorId: string, wallet?: string) =>
			wallet
				? (['creators', creatorId, 'lockup', wallet] as const)
				: (['creators', creatorId, 'lockup'] as const),
		whitelist: (creatorId: string) =>
			['creators', creatorId, 'whitelist'] as const,
		roles: (creatorId: string) => ['creators', creatorId, 'roles'] as const,
		earlyIncentive: (creatorId: string) =>
			['creators', creatorId, 'early-incentive'] as const,
		secondaryPrices: (creatorId: string, range: string) =>
			['creators', creatorId, 'secondary-prices', range] as const,
		// Order-book depth for the market depth chart (#1220).
		depth: (creatorId: string, levels: number) =>
			['creators', creatorId, 'depth', levels] as const,
		// Content gate configuration for the creator dashboard panel (#1221).
		gateConfig: (creatorId: string) =>
			['creators', creatorId, 'gate-config'] as const,
		// Wallet-scoped access check (#1207): connecting or disconnecting a
		// wallet resolves a different key and reruns the `check_access` read.
		contentGateAccess: (creatorId: string, walletAddress: string) =>
			['creators', creatorId, 'gate-access', walletAddress] as const,
		tierSubscription: (creatorId: string, walletAddress: string) =>
			['creators', creatorId, 'tier-subscription', walletAddress] as const,
		paymentSchedule: (creatorId: string) =>
			['creators', creatorId, 'payment-schedule'] as const,
		publicProfile: (address: string) =>
			['creators', 'public-profile', address] as const,
		keyDeployment: (keyId: string) =>
			['creators', 'deployment', keyId] as const,
		discovery: {
			all: () => ['creators', 'discovery'] as const,
			trending: () => ['creators', 'discovery', 'trending'] as const,
			newListings: () => ['creators', 'discovery', 'newListings'] as const,
			spotlight: () => ['creators', 'discovery', 'spotlight'] as const,
			campaigns: (wallet?: string) =>
				['creators', 'discovery', 'campaigns', wallet ?? ''] as const,
		},
	},
	campaigns: {
		all: () => ['campaigns'] as const,
		list: (wallet?: string) => ['campaigns', 'list', wallet ?? ''] as const,
	},
	wallet: {
		holdings: (address: string) => ['wallet', address, 'holdings'] as const,
		nonce: (address: string) => ['wallet', address, 'nonce'] as const,
		badges: (address: string) => ['wallet', address, 'badges'] as const,
		soulboundBadges: (address: string) =>
			['wallet', address, 'soulboundBadges'] as const,
		balanceHistory: (address: string, keyId?: string, range?: string) =>
			[
				'wallet',
				address,
				'balanceHistory',
				keyId ?? 'all',
				range ?? 'all',
			] as const,
		badgeMetrics: (address: string) =>
			['wallet', address, 'badgeMetrics'] as const,
		receivedGifts: (address: string) =>
			['wallet', address, 'receivedGifts'] as const,
		portfolioHistory: (address: string, range: string) =>
			['wallet', address, 'portfolioHistory', range] as const,
		activity: (address: string) => ['wallet', address, 'activity'] as const,
		tradeHistory: (address: string) =>
			['wallet', address, 'tradeHistory'] as const,
		allTradeHistory: (address: string) =>
			['wallet', address, 'allTradeHistory'] as const,
		vestingPositions: (address: string) =>
			['wallet', address, 'vestingPositions'] as const,
		stakingPositions: (address: string) =>
			['wallet', address, 'stakingPositions'] as const,
		xlmBalance: (address: string) =>
			['wallet', address, 'xlmBalance'] as const,
		vaultPosition: (address: string) =>
			['wallet', address, 'vaultPosition'] as const,
		feeDiscount: (address: string) =>
			['wallet', address, 'fee-discount'] as const,
	},
	lp: {
		all: () => ['lp'] as const,
		positions: (wallet: string) => ['lp', 'positions', wallet] as const,
		pool: (keyId: string) => ['lp', 'pool', keyId] as const,
		keyPositions: (keyId: string, wallet: string) =>
			['lp', 'key-positions', keyId, wallet] as const,
	},
	transaction: {
		status: (hash: string) => ['transaction', hash, 'status'] as const,
	},
	permit: {
		nonce: (contractId: string, owner: string) =>
			['permit', contractId, owner, 'nonce'] as const,
	},
	notifications: {
		all: () => ['notifications'] as const,
		list: (userId: string) => ['notifications', userId, 'list'] as const,
	},
	sessions: {
		all: () => ['sessions'] as const,
		list: (userId: string) => ['sessions', userId, 'list'] as const,
	},
	alerts: {
		all: () => ['alerts'] as const,
		active: (userId: string) => ['alerts', userId, 'active'] as const,
	},
	leaderboard: {
		all: () => ['leaderboard'] as const,
		volume: (window: VolumeWindow = '24h') =>
			['leaderboard', 'volume', window] as const,
		ratings: () => ['leaderboard', 'ratings'] as const,
	},
	activity: {
		all: () => ['activity'] as const,
		recent: (limit = 5) => ['activity', 'recent', limit] as const,
	},
	admin: {
		treasury: () => ['admin', 'treasury', 'balance'] as const,
		treasuryDistributions: () =>
			['admin', 'treasury', 'distributions'] as const,
		treasuryFees: () => ['admin', 'treasury', 'fees'] as const,
		oracleCallers: () => ['admin', 'oracle', 'callers'] as const,
		multiSigPending: () => ['admin', 'multisig', 'pending'] as const,
		multiSigHistory: () => ['admin', 'multisig', 'history'] as const,
		timelockPending: () => ['admin', 'timelock', 'pending'] as const,
		timelockHistory: () => ['admin', 'timelock', 'history'] as const,
		aclWhitelist: () => ['admin', 'acl', 'whitelist'] as const,
		aclHistory: () => ['admin', 'acl', 'history'] as const,
		upgradeProxyStatus: () => ['admin', 'proxy', 'status'] as const,
		upgradeProxyPending: () => ['admin', 'proxy', 'pending'] as const,
		upgradeProxyHistory: () => ['admin', 'proxy', 'history'] as const,
		// Privileged-action audit log viewer (#1415). Filters are part of the
		// key so each filtered page set is cached independently.
		auditLog: {
			all: () => ['admin', 'audit-log'] as const,
			list: (filters?: Record<string, unknown>) =>
				['admin', 'audit-log', 'list', filters ?? null] as const,
			export: (filters?: Record<string, unknown>) =>
				['admin', 'audit-log', 'export', filters ?? null] as const,
		},
		referralHolds: {
			all: () => ['admin', 'referral-holds'] as const,
			list: (filters: ReferralHoldFilters = {}) =>
				[
					'admin',
					'referral-holds',
					'list',
					filters.status ?? null,
					filters.reason ?? null,
				] as const,
			summary: () => ['admin', 'referral-holds', 'summary'] as const,
			detail: (id: string) =>
				['admin', 'referral-holds', 'detail', id] as const,
		},
	},
	governance: {
		all: () => ['governance'] as const,
		proposals: (creatorId?: string) =>
			['governance', 'proposals', creatorId ?? null] as const,
		proposal: (id: string) => ['governance', 'proposal', id] as const,
		snapshot: (proposalId: string, voter: string) =>
			['governance', 'proposal', proposalId, 'snapshot', voter] as const,
		vote: (proposalId: string) =>
			['governance', 'proposal', proposalId, 'vote'] as const,
		proposalVotes: (id: string) =>
			['governance', 'proposal', id, 'votes'] as const,
		events: (type?: string) =>
			['governance', 'events', type ?? 'all'] as const,
		admin: () => ['governance', 'admin'] as const,
	},
	conviction: {
		all: () => ['conviction'] as const,
		proposals: () => ['conviction', 'proposals'] as const,
		proposal: (id: string) => ['conviction', 'proposal', id] as const,
		balances: (userAddress?: string) =>
			['conviction', 'balances', userAddress ?? 'default'] as const,
	},
	oracle: {
		all: () => ['oracle'] as const,
		status: (asset: string) =>
			['oracle', 'status', asset.toUpperCase()] as const,
	},
	ragequit: {
		all: () => ['ragequit'] as const,
		state: (proposalId: string, userAddress?: string) =>
			['ragequit', proposalId, userAddress ?? 'default'] as const,
	},
	stream: {
		all: () => ['stream'] as const,
		list: (creatorAddress?: string) =>
			['stream', 'list', creatorAddress ?? 'default'] as const,
		detail: (streamId: string) => ['stream', 'detail', streamId] as const,
	},
	mergeProposal: {
		bySourceKey: (sourceKeyId: string) =>
			['mergeProposal', 'source', sourceKeyId] as const,
	},
	keyMerge: {
		all: () => ['keyMerge'] as const,
		config: () => ['keyMerge', 'config'] as const,
		ownedKeys: (wallet: string) =>
			['keyMerge', 'ownedKeys', wallet] as const,
		byKey: (keyId: string) => ['keyMerge', 'byKey', keyId] as const,
	},
	staker: {
		protocolRevenue: (wallet: string) =>
			['staker', wallet, 'protocol-revenue'] as const,
	},
	search: {
		all: () => ['search'] as const,
		query: (q: string) => ['search', q] as const,
	},
	referrals: {
		all: () => ['referrals'] as const,
		summary: (wallet: string) => ['referrals', wallet, 'summary'] as const,
		wallets: (wallet: string) => ['referrals', wallet, 'wallets'] as const,
	},
	staking: {
		all: () => ['staking'] as const,
		dashboard: (wallet: string) => ['staking', wallet, 'dashboard'] as const,
	},
	publicPortfolio: {
		byHandle: (handle: string) => ['publicPortfolio', handle] as const,
	},
	airdropClaims: {
		all: () => ['airdropClaims'] as const,
		list: (wallet: string) => ['airdropClaims', wallet, 'list'] as const,
	},
	keyRentals: {
		all: () => ['keyRentals'] as const,
		available: () => ['keyRentals', 'available'] as const,
		wallet: (wallet: string) => ['keyRentals', 'wallet', wallet] as const,
		activeRenter: (keyId: string, wallet: string) =>
			['keyRentals', 'activeRenter', keyId, wallet] as const,
	},
	atomicSwap: {
		all: () => ['atomic-swap'] as const,
		proposal: (proposalId: string) =>
			['atomic-swap', 'proposal', proposalId] as const,
		proposals: (address: string, status?: string) =>
			['atomic-swap', 'proposals', address, status ?? 'all'] as const,
		history: (address: string) =>
			['atomic-swap', 'history', address] as const,
	},
	bundles: {
		all: (creatorId: string) => ['bundles', creatorId] as const,
		list: (creatorId: string) => ['bundles', creatorId, 'list'] as const,
		marketplace: {
			all: () => ['bundles', 'marketplace'] as const,
			list: () => ['bundles', 'marketplace', 'list'] as const,
			detail: (bundleId: string) =>
				['bundles', 'marketplace', 'detail', bundleId] as const,
		},
	},
	status: {
		all: () => ['status'] as const,
		platform: () => ['status', 'platform'] as const,
	},
	protocolAnalytics: {
		all: () => ['protocolAnalytics'] as const,
		data: (range: ProtocolTimeRange = '30d') =>
			['protocolAnalytics', 'data', range] as const,
	},
	escape: {
		all: () => ['escape'] as const,
		status: () => ['escape', 'status'] as const,
	},
	keyLeaderboard: {
		all: () => ['analytics', 'keys', 'leaderboard'] as const,
		byMetric: (metric: LeaderboardMetric = 'volume') =>
			['analytics', 'keys', 'leaderboard', metric] as const,
		holders: (keyId: string, metric: KeyHolderLeaderboardMetric = 'volume') =>
			['keys', keyId, 'leaderboard', metric] as const,
	},
	// Creator earnings dashboard with per-stream claim state (#1258).
	creatorEarnings: {
		all: () => ['creatorEarnings'] as const,
		detail: (creatorId: string, wallet: string) =>
			['creatorEarnings', creatorId, wallet] as const,
	},
	creatorRevenue: {
		all: () => ['creatorRevenue'] as const,
		summary: (creatorId: string) =>
			['creatorRevenue', creatorId, 'summary'] as const,
		history: (creatorId: string, interval: string) =>
			['creatorRevenue', creatorId, 'history', interval] as const,
		withdrawals: (creatorId: string) =>
			['creatorRevenue', creatorId, 'withdrawals'] as const,
		distributions: (creatorId: string) =>
			['creatorRevenue', creatorId, 'distributions'] as const,
	},
	// Creator-side dividend declarations with holder pro-rata preview (#1657).
	keyDividends: {
		all: () => ['keyDividends'] as const,
		byKey: (keyId: string) => ['keyDividends', keyId] as const,
	},
	// Holder-facing distribution history, running total and 12-month chart (#1259).
	distributions: {
		all: () => ['distributions'] as const,
		overview: (wallet: string) =>
			['distributions', wallet, 'overview'] as const,
		history: (wallet: string, type: string, page: number) =>
			['distributions', wallet, 'history', type, page] as const,
	},
	// Holder-facing revenue share claims (#1223).
	revenueShare: {
		all: () => ['revenueShare'] as const,
		distributions: (keyId: string, wallet: string) =>
			['revenueShare', keyId, 'distributions', wallet] as const,
	},
	stakingVault: {
		/** Active vault stakes for a (wallet, key) pair. */
		stakes: (wallet: string, keyId: string) =>
			['staking-vault', 'stakes', wallet, keyId] as const,
	},
	keyStaking: {
		/** Pool-level rate + total staked for a key (#1593). */
		pool: (keyId: string) => ['key-staking', keyId, 'pool'] as const,
		/** Wallet-scoped staking position for a key (#1593). */
		position: (keyId: string, wallet: string) =>
			['key-staking', keyId, 'position', wallet] as const,
	},
	milestoneRewards: {
		byWallet: (wallet: string) => ['milestone-rewards', wallet] as const,
	},
	rebalance: {
		preview: (wallet: string) => ['rebalance', wallet, 'preview'] as const,
	},
	autoInvest: {
		all: () => ['auto-invest'] as const,
		rules: () => ['auto-invest', 'rules'] as const,
		history: (limit?: number) =>
			['auto-invest', 'history', limit ?? 50] as const,
		settings: () => ['auto-invest', 'settings'] as const,
	},
	keySubscription: {
		all: () => ['keySubscription'] as const,
		list: (wallet: string) => ['keySubscription', 'list', wallet] as const,
		detail: (creatorId: string, wallet: string) =>
			['keySubscription', 'detail', creatorId, wallet] as const,
	},
	supportTickets: {
		mine: () => ['support-tickets', 'mine'] as const,
	},
	apiKeys: {
		all: () => ['api-keys'] as const,
		list: () => ['api-keys', 'list'] as const,
	},
	// Shared API rate-limit state (#1402): the active 429 wait window used to
	// gate retries, disable triggering buttons and pause background polling.
	rateLimit: {
		all: () => ['rateLimit'] as const,
		state: () => ['rateLimit', 'state'] as const,
	},
	// OpenAPI document powering the public API docs portal (#1416).
	openapi: {
		all: () => ['openapi'] as const,
		document: () => ['openapi', 'document'] as const,
	},
	launches: {
		all: () => ['launches'] as const,
	},
	verificationApplication: {
		all: () => ['verification-application'] as const,
		mine: () => ['verification-application', 'mine'] as const,
	},
	curveParams: {
		all: () => ['curve-params'] as const,
		byKey: (keyId: string) => ['curve-params', keyId] as const,
	},
	walletSession: {
		all: () => ['wallet'] as const,
		notifications: () => ['notifications'] as const,
		sessions: () => ['sessions'] as const,
		alerts: () => ['alerts'] as const,
	},
	bounties: {
		all: () => ['bounties'] as const,
		list: (filters?: Record<string, unknown>) =>
			['bounties', 'list', filters ?? null] as const,
		detail: (bountyId: string) => ['bounties', 'detail', bountyId] as const,
		submissions: (bountyId: string) =>
			['bounties', 'submissions', bountyId] as const,
	},
	broadcasts: {
		all: () => ['broadcasts'] as const,
		holders: (keyId: string) => ['broadcasts', 'holders', keyId] as const,
		history: (keyId: string) => ['broadcasts', 'history', keyId] as const,
		optIns: (wallet: string) => ['broadcasts', 'opt-ins', wallet] as const,
	},
	mediaKit: {
		all: () => ['media-kit'] as const,
		settings: (keyId: string) => ['media-kit', 'settings', keyId] as const,
		public: (handle: string) => ['media-kit', 'public', handle] as const,
	},
	grants: {
		all: () => ['grants'] as const,
		pages: (filters?: Record<string, unknown>) =>
			['grants', 'pages', filters ?? null] as const,
		detail: (grantId: string) => ['grants', 'detail', grantId] as const,
	},
	events: {
		all: () => ['events'] as const,
		list: (creator?: string) => ['events', 'list', creator ?? ''] as const,
		redemption: (eventId: string, wallet: string) =>
			['events', 'redemption', eventId, wallet] as const,
	},
	feeChange: {
		all: () => ['fee-change'] as const,
		pending: () => ['fee-change', 'pending'] as const,
	},
	dca: {
		all: () => ['dca-plans'] as const,
		byWallet: (wallet?: string) => ['dca-plans', wallet ?? 'all'] as const,
	},
	ambassador: {
		all: () => ['ambassador'] as const,
		stats: (wallet?: string, range: string = '30d') =>
			['ambassador', 'stats', wallet ?? 'anonymous', range] as const,
	},
	collections: {
		all: () => ['collections'] as const,
		list: () => ['collections', 'list'] as const,
		detail: (slug: string) => ['collections', 'detail', slug] as const,
		featured: () => ['collections', 'featured'] as const,
		followed: (wallet: string) =>
			['collections', 'followed', wallet] as const,
	},
	backtest: {
		historicalPrices: (keyId: string, range: string) =>
			['backtest', 'prices', keyId, range] as const,
		xlmPrices: (range: string) => ['backtest', 'xlm-prices', range] as const,
		keyCreatedDate: (keyId: string) =>
			['backtest', 'key-created', keyId] as const,
	},
	positionCalculator: {
		quote: (keyId: string, quantity: number, side: string) =>
			['position', 'quote', keyId, quantity, side] as const,
	},
	holdingTriggers: {
		byHolding: (holdingId: string) =>
			['triggers', 'holding', holdingId] as const,
		all: (wallet: string) => ['triggers', 'all', wallet] as const,
		active: (wallet: string) => ['triggers', 'active', wallet] as const,
		byId: (triggerId: string) => ['triggers', 'detail', triggerId] as const,
	},
} as const;
