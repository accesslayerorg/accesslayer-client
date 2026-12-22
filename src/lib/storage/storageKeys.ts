/**
 * Single registry of every Web Storage key the client uses (#1528).
 *
 * New keys must be created with `namespacedKey()` so they are prefixed with
 * the app namespace and a schema version (`accesslayer:v1:<name>`). Bump the
 * version when a stored shape changes incompatibly and add an entry to
 * `STORAGE_MIGRATIONS` so existing users keep their data.
 *
 * Keys marked "legacy" predate the namespacing scheme. Their physical names
 * are kept as-is so existing preferences survive; they are listed here so the
 * full set of keys lives in one place.
 */

export const STORAGE_NAMESPACE = 'accesslayer';

/** Builds a namespaced, versioned storage key: `accesslayer:v<version>:<name>`. */
export function namespacedKey(name: string, version = 1): string {
	return `${STORAGE_NAMESPACE}:v${version}:${name}`;
}

export const STORAGE_KEYS = {
	// ── Namespaced, versioned keys ──────────────────────────────────────
	tickerSettings: namespacedKey('ticker-settings'),
	paperPortfolio: namespacedKey('paper-portfolio'),
	hasBought: namespacedKey('has-bought'),
	protocolUpgradeDismissed: namespacedKey('protocol-upgrade-dismissed'),
	discoverySavedViews: namespacedKey('discovery-saved-views'),
	timezone: namespacedKey('timezone'),
	storageMigrations: namespacedKey('storage-migrations'),

	// ── Legacy keys (physical names preserved) ──────────────────────────
	theme: 'al:theme',
	accent: 'al:accent',
	currency: 'al:currency',
	slippage: 'al:slippage',
	addressBook: 'al:address-book',
	socialRecovery: 'al:social-recovery',
	installPromptDismissed: 'al:install-prompt-dismissed',
	connectWalletBannerDismissed: 'connect-wallet-banner-dismissed',
	watchlist: 'accesslayer.watchlist',
	recentlyViewed: 'accesslayer.recently-viewed',
	keyCostBasis: 'accesslayer.key-cost-basis',
	creatorFollows: 'accesslayer.following-creators',
	reducedMotion: 'accesslayer.motion-reduced',
	bundleCart: 'accesslayer.bundle-cart',
	batchTrade: 'accesslayer.batch-trade',
	keyComparison: 'accesslayer.key-comparison',
	pendingTransactions: 'accesslayer.pendingTransactions',
	signerPreference: 'accesslayer.signer.preference',
	embeddedWalletSession: 'accesslayer.embeddedWallet.session',
	transactionCompactView: 'accesslayer.transaction-compact-view',
	creatorPage: 'accesslayer.creator-page',
	creatorScrollY: 'accesslayer.creator-scrollY',
	creatorListMode: 'accesslayer.creator-list-mode',
	creatorVisibleCount: 'accesslayer.creator-visibleCount',
	priceAlerts: 'accesslayer:price-alerts',
	userPreferences: 'accesslayer:user-preferences',
	launchReminders: 'accesslayer:launch-reminders',
	screenerSavedScreens: 'accesslayer:screener-saved-screens',
	selectedApiKey: 'accesslayer:selected-api-key',
	userProfile: 'accesslayer_user',
	adminSession: 'accesslayer_admin_session',
} as const;

/** Prefixes for per-entity keys (`<prefix><id>`). */
export const STORAGE_KEY_PREFIXES = {
	creatorAccent: 'al:creator-accent:',
	proposalNotify: 'proposal_notify_',
	qaSession: 'accesslayer:qa:',
	keyPerks: 'accesslayer:key-perks:',
	riskAck: 'accesslayer:risk-ack:',
	graduationCelebrated: 'accesslayer:graduation-celebrated:',
	splitDismissed: 'accesslayer.split_dismissed.',
	chartAnnotations: 'chart-annotations:',
	roadmap: 'roadmap_',
	atomicSwapProposal: 'atomic_swap_proposal_',
	atomicSwapProposals: 'atomic_swap_proposals_',
	atomicSwapHistory: 'atomic_swap_history_',
} as const;

export type StorageKeyName = keyof typeof STORAGE_KEYS;

export interface StorageMigration {
	/** Stable id, recorded once the migration has run. */
	id: string;
	/** Legacy key to read from. */
	from: string;
	/** New key to write to; omit to simply delete `from`. */
	to?: string;
}

/**
 * Ordered, idempotent migrations applied once at startup by
 * `runStorageMigrations()`.
 */
export const STORAGE_MIGRATIONS: readonly StorageMigration[] = [
	{
		id: '2026-12-paper-portfolio',
		from: 'paper_portfolio',
		to: STORAGE_KEYS.paperPortfolio,
	},
	{ id: '2026-12-has-bought', from: 'has_bought', to: STORAGE_KEYS.hasBought },
	{
		id: '2026-12-protocol-upgrade-dismissed',
		from: 'protocol-upgrade-dismissed',
		to: STORAGE_KEYS.protocolUpgradeDismissed,
	},
	{
		id: '2026-12-discovery-saved-views',
		from: 'discovery:saved-views',
		to: STORAGE_KEYS.discoverySavedViews,
	},
	{
		id: '2026-12-timezone',
		from: 'accesslayer-timezone-preference',
		to: STORAGE_KEYS.timezone,
	},
];
