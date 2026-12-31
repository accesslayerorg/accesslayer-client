import type { ReactNode } from 'react';
import RootLayout from './components/common/RootLayout';
import { RedirectCreatorDetail, RedirectCreatorDashboard } from './components/common/CreatorRedirects';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import MediaKitPage from './pages/MediaKitPage';
import PublicPressPage from './pages/PublicPressPage';
import UnsubscribePage from './pages/UnsubscribePage';
import MarketplacePage from './pages/MarketplacePage';
import MarketingPage from './pages/MarketingPage';
import WatchlistPage from './pages/WatchlistPage';
import ScreenerPage from './pages/ScreenerPage';
import BacktestPage from './pages/BacktestPage';
import CollectionsPage from './pages/CollectionsPage';
import CollectionDetailPage from './pages/CollectionDetailPage';
import CreatorEarningsPage from './pages/CreatorEarningsPage';
import FlaggedTradesPage from './pages/FlaggedTradesPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ReferralHoldsPage from './pages/ReferralHoldsPage';
import CreatorDetailPage from './pages/CreatorDetailPage';
import CreatorDashboardPage from './pages/CreatorDashboardPage';
import KeyRolesPage from './pages/KeyRolesPage';
import CreatorPublicProfilePage from './pages/CreatorPublicProfilePage';
import NotificationsPage from './pages/NotificationsPage';
import OtcTradePage from './pages/OtcTradePage';
import AccountSettingsPage from './pages/AccountSettingsPage';
import NotificationPreferencesPage from './pages/NotificationPreferencesPage';
import PriceAlertsSettingsPage from './pages/PriceAlertsSettingsPage';
import TransactionHistoryPage from './pages/TransactionHistoryPage';
import LeaderboardPage from './pages/LeaderboardPage';
import DiscoveryPage from './pages/DiscoveryPage';
import ProfilePage from './pages/ProfilePage';
import FollowingPage from './pages/FollowingPage';
import ComparePage from './pages/ComparePage';
import GovernancePage from './pages/GovernancePage';
import GovernanceFeedPage from './pages/GovernanceFeedPage';
import ProposalDetailPage from './pages/ProposalDetailPage';
import ConvictionProposalsPage from './pages/ConvictionProposalsPage';
import ReferralDashboardPage from './pages/ReferralDashboardPage';
import CreateCreatorKeyPage from './pages/CreateCreatorKeyPage';
import StakingDashboardPage from './pages/StakingDashboardPage';
import BorrowPage from './pages/BorrowPage';
import RevenueDistributionHistoryPage from './pages/RevenueDistributionHistoryPage';
import BundleManagementPage from './pages/BundleManagementPage';
import CreatorRevenueDashboardPage from './pages/CreatorRevenueDashboardPage';
import EarningsStreamPage from './pages/EarningsStreamPage';
import SpotlightAuctionPage from './pages/SpotlightAuctionPage';
import DutchAuctionPage from './pages/SpotlightAuctionPage';
import AtomicSwapCreatePage from './pages/AtomicSwapCreatePage';
import AtomicSwapProposalPage from './pages/AtomicSwapProposalPage';
import StatusPage from './pages/StatusPage';
import HolderLeaderboardPage from './pages/HolderLeaderboardPage';
import BundlesPage from './pages/BundlesPage';
import BundleDetailPage from './pages/BundleDetailPage';
import SearchResultsPage from './pages/SearchResultsPage';
import KeyDiscoveryFeedPage from './pages/KeyDiscoveryFeedPage';
import KeyDiscoveryLeaderboardPage from './pages/KeyDiscoveryLeaderboardPage';
import WalletPortfolioPage from './pages/WalletPortfolioPage';
import CampaignsPage from './pages/CampaignsPage';
import LaunchesPage from './pages/LaunchesPage';
import CreatorVerificationPage from './pages/CreatorVerificationPage';
import CurveExplainerPage from './pages/CurveExplainerPage';
import RentalMarketPage from './pages/RentalMarketPage';
import MyRentalsPage from './pages/MyRentalsPage';
import AutoInvestDashboardPage from './pages/AutoInvestDashboardPage';
import AirdropClaimsPage from './pages/AirdropClaimsPage';
import DistributionsPage from './pages/DistributionsPage';
import ProtocolAnalyticsPage from './pages/ProtocolAnalyticsPage';
import EscapeRedeemPage from './pages/EscapeRedeemPage';
import LpPositionsPage from './pages/LpPositionsPage';
import ProposalCreatePage from './pages/ProposalCreatePage';
import ApiKeysPage from './pages/ApiKeysPage';
import GuardiansPage from './pages/GuardiansPage';
import GuardianApprovePage from './pages/GuardianApprovePage';
import RetirementBuybackConfirmedPage from './pages/RetirementBuybackConfirmedPage';
import RouteErrorBoundary from './components/common/RouteErrorBoundary';
import AdminLoginPage from './pages/AdminLoginPage';
import AdminTwoFactorSetupPage from './pages/AdminTwoFactorSetupPage';
import AdminTwoFactorChallengePage from './pages/AdminTwoFactorChallengePage';
import AdminTwoFactorGuard from './components/admin/AdminTwoFactorGuard';
import AuditLogPage from './pages/AuditLogPage';
import ApiDocsPage from './pages/ApiDocsPage';
import BountyBoardPage from './pages/BountyBoardPage';
import ManageBountyPage from './pages/ManageBountyPage';
import GrantsPage from './pages/GrantsPage';
import GrantDetailPage from './pages/GrantDetailPage';
import EventsPage from './pages/EventsPage';
import DcaPlansPage from './pages/DcaPlansPage';
import EmbedGeneratorPage from './pages/EmbedGeneratorPage';
import EmbedWidgetView from './components/creator/EmbedWidgetView';
import AmbassadorDashboardPage from './pages/AmbassadorDashboardPage';

function withRouteErrorBoundary(element: ReactNode, routeName: string) {
	return (
		<RouteErrorBoundary routeName={routeName}>{element}</RouteErrorBoundary>
	);
}

export const routes = [
	{
		element: <RootLayout />,
		children: [
			{
				path: '/',
				element: withRouteErrorBoundary(<HomePage />, 'Marketplace'),
			},
			{
				path: '/creators',
				element: withRouteErrorBoundary(<HomePage />, 'Marketplace'),
			},
			{
				path: '/marketplace',
				element: withRouteErrorBoundary(<MarketplacePage />, 'Marketplace'),
			},
			{
				// Public marketing/about page linked from the header and footer.
				path: '/about',
				element: withRouteErrorBoundary(<MarketingPage />, 'About'),
			},
			{
				// Bookmarked creator keys for the connected wallet.
				path: '/watchlist',
				element: withRouteErrorBoundary(<WatchlistPage />, 'Watchlist'),
			},
			{
				// Curated collections of creator keys (#1481).
				path: '/collections',
				element: withRouteErrorBoundary(<CollectionsPage />, 'Collections'),
			},
			{
				path: '/collections/:slug',
				element: withRouteErrorBoundary(
					<CollectionDetailPage />,
					'Collection detail'
				),
			},
			{
				// Advanced key screener with AND-combined metric rules (#1454).
				path: '/screener',
				element: withRouteErrorBoundary(<ScreenerPage />, 'Key screener'),
			},
			{
				// Hypothetical historical purchase simulator (#1473).
				path: '/tools/backtest',
				element: withRouteErrorBoundary(
					<BacktestPage />,
					'Backtest simulator'
				),
			},
			{
				path: '/bundles',
				element: <BundlesPage />,
			},
			{
				path: '/bundles/:id',
				element: <BundleDetailPage />,
			},
			{
				path: '/discovery',
				element: <DiscoveryPage />,
			},
			{
				path: '/discover',
				element: <DiscoveryPage />,
			},
			{
				// Key discovery feed with sort + category filters (#1113).
				path: '/discovery/feed',
				element: <KeyDiscoveryFeedPage />,
			},
			{
				// Key rental market: listings with fee, max days and collateral (#1360).
				path: '/rentals',
				element: withRouteErrorBoundary(
					<RentalMarketPage />,
					'Key rentals'
				),
			},
			{
				// OTC key trade escrow screen (#1383).
				path: '/otc/:id',
				element: withRouteErrorBoundary(<OtcTradePage />, 'OTC Trade'),
			},
			{
				// Listed, rented out and rented in keys for the wallet (#1360).
				path: '/rentals/mine',
				element: withRouteErrorBoundary(<MyRentalsPage />, 'My rentals'),
			},
			{
				// Full list of seasonal campaigns linked from discovery (#1226).
				path: '/campaigns',
				element: <CampaignsPage />,
			},
			{
				// Key discovery leaderboard ranking top performing keys (#1206).
				path: '/discovery/leaderboard',
				element: withRouteErrorBoundary(
					<KeyDiscoveryLeaderboardPage />,
					'Key discovery leaderboard'
				),
			},
			{
				path: '/leaderboard',
				element: <LeaderboardPage />,
			},
			{
				path: '/launches',
				element: withRouteErrorBoundary(<LaunchesPage />, 'Launches'),
			},
			{
				path: '/creator/media-kit',
				element: withRouteErrorBoundary(<MediaKitPage />, 'Media kit'),
			},
			{
				path: '/k/:handle/press',
				element: withRouteErrorBoundary(<PublicPressPage />, 'Press page'),
			},
			{
				path: '/unsubscribe/:token',
				element: withRouteErrorBoundary(<UnsubscribePage />, 'Unsubscribe'),
			},
			{
				path: '/creator/verification',
				element: withRouteErrorBoundary(
					<CreatorVerificationPage />,
					'Creator verification'
				),
			},
			{
				path: '/learn/bonding-curve',
				element: withRouteErrorBoundary(
					<CurveExplainerPage />,
					'Bonding curve explainer'
				),
			},
			{
				path: '/creator/:id',
				element: <RedirectCreatorDetail />,
			},
			{
				path: '/creators/:id',
				element: withRouteErrorBoundary(
					<CreatorDetailPage />,
					'Key detail'
				),
			},
			{
				path: '/keys/:id/retirement/confirmed',
				element: withRouteErrorBoundary(
					<RetirementBuybackConfirmedPage />,
					'Retirement buyback confirmation'
				),
			},
			{
				path: '/keys/:id',
				element: withRouteErrorBoundary(
					<CreatorDetailPage />,
					'Key detail'
				),
			},
			{
				// Dutch auction buying page with live descending price (secondary sales).
				path: '/auctions/:id',
				element: withRouteErrorBoundary(
					<DutchAuctionPage />,
					'Dutch auction'
				),
			},
			{
				path: '/keys/:keyId/lp',
				element: withRouteErrorBoundary(
					<LpPositionsPage />,
					'Liquidity positions'
				),
			},
			{
				path: '/keys/:keyId/lp/:wallet',
				element: withRouteErrorBoundary(
					<LpPositionsPage />,
					'Liquidity positions'
				),
			},
			{
				path: '/lp-positions',
				element: withRouteErrorBoundary(
					<LpPositionsPage />,
					'Liquidity positions'
				),
			},
			{
				path: '/liquidity',
				element: withRouteErrorBoundary(
					<LpPositionsPage />,
					'Liquidity positions'
				),
			},
			{
				path: '/creator/:id/leaderboard',
				element: <HolderLeaderboardPage />,
			},
			{
				path: '/creators/:id/leaderboard',
				element: <HolderLeaderboardPage />,
			},
			{
				path: '/creator/:address/profile',
				element: <CreatorPublicProfilePage />,
			},
			{
				path: '/creators/:address/profile',
				element: <CreatorPublicProfilePage />,
			},
			{
				path: '/creator/:id/dashboard',
				element: <RedirectCreatorDashboard />,
			},
			{
				path: '/creators/:id/dashboard',
				element: <CreatorDashboardPage />,
			},
			{
				path: '/creator/:id/roles',
				element: withRouteErrorBoundary(<KeyRolesPage />, 'Key ACL Roles'),
			},
			{
				path: '/creators/:id/roles',
				element: withRouteErrorBoundary(<KeyRolesPage />, 'Key ACL Roles'),
			},
			{
				path: '/creator/:id/bundles',
				element: <BundleManagementPage />,
			},
			{
				path: '/creators/:id/bundles',
				element: <BundleManagementPage />,
			},
			{
				path: '/creator/:id/spotlight',
				element: <SpotlightAuctionPage />,
			},
			{
				path: '/creators/:id/spotlight',
				element: <SpotlightAuctionPage />,
			},
			{
				path: '/creator/:id/revenue',
				element: <CreatorRevenueDashboardPage />,
			},
			{
				path: '/creators/:id/revenue',
				element: <CreatorRevenueDashboardPage />,
			},
			{
				path: '/creator/revenue',
				element: <CreatorRevenueDashboardPage />,
			},
			{
				// Creator earnings dashboard with per-stream claims (#1258).
				path: '/creator/earnings',
				element: withRouteErrorBoundary(
					<CreatorEarningsPage />,
					'Creator earnings'
				),
			},
			{
				path: '/creator/:id/earnings',
				element: withRouteErrorBoundary(
					<CreatorEarningsPage />,
					'Creator earnings'
				),
			},
			{
				path: '/creator/stream',
				element: withRouteErrorBoundary(
					<EarningsStreamPage />,
					'Creator Earnings Stream'
				),
			},
			{
				path: '/notifications',
				element: <NotificationsPage />,
			},
			{
				path: '/settings',
				element: <AccountSettingsPage />,
			},
			{
				path: '/account/settings',
				element: <AccountSettingsPage />,
			},
			{
				path: '/profile',
				element: withRouteErrorBoundary(<ProfilePage />, 'Portfolio'),
			},
			{
				path: '/profile/:wallet',
				element: withRouteErrorBoundary(<ProfilePage />, 'Portfolio'),
			},
			{
				// Wallet portfolio table with holdings + PnL breakdown (#1116).
				path: '/portfolio',
				element: withRouteErrorBoundary(
					<WalletPortfolioPage />,
					'Wallet portfolio'
				),
			},
			{
				// Dollar-cost averaging recurring purchase plans (#1470).
				path: '/portfolio/dca',
				element: withRouteErrorBoundary(<DcaPlansPage />, 'DCA Plans'),
			},
			{
				// Creator embeddable stats badge and widget generator (#1479).
				path: '/creator/embed',
				element: withRouteErrorBoundary(
					<EmbedGeneratorPage />,
					'Embed Generator'
				),
			},
			{
				// Standalone embeddable iframe widget (#1479).
				path: '/embed/widget/:id',
				element: withRouteErrorBoundary(<EmbedWidgetView />, 'Key Widget'),
			},
			{
				// Ambassador and affiliate dashboard (#1478).
				path: '/ambassador',
				element: withRouteErrorBoundary(
					<AmbassadorDashboardPage />,
					'Ambassador Dashboard'
				),
			},
			{
				path: '/following',
				element: <FollowingPage />,
			},
			{
				path: '/compare',
				element: <ComparePage />,
			},
			{
				path: '/governance',
				element: <GovernancePage />,
			},
			{
				path: '/governance/conviction',
				element: withRouteErrorBoundary(
					<ConvictionProposalsPage />,
					'Conviction Governance'
				),
			},
			{
				path: '/governance/activity',
				element: withRouteErrorBoundary(
					<GovernanceFeedPage />,
					'Governance Activity'
				),
			},
			{
				path: '/governance/create',
				element: <ProposalCreatePage />,
			},
			{
				path: '/governance/new',
				element: <ProposalCreatePage />,
			},
			{
				path: '/governance/:proposalId',
				element: <ProposalDetailPage />,
			},
			{
				path: '/referrals',
				element: <ReferralDashboardPage />,
			},
			{
				path: '/create-key',
				element: <CreateCreatorKeyPage />,
			},
			{
				path: '/staking',
				element: <StakingDashboardPage />,
			},
			{
				path: '/borrow',
				element: withRouteErrorBoundary(<BorrowPage />, 'Borrow'),
			},
			{
				path: '/bounties',
				element: withRouteErrorBoundary(
					<BountyBoardPage />,
					'Bounty board'
				),
			},
			{
				path: '/bounties/manage',
				element: withRouteErrorBoundary(
					<ManageBountyPage />,
					'Manage bounties'
				),
			},
			{
				path: '/bounties/manage/:id',
				element: withRouteErrorBoundary(
					<ManageBountyPage />,
					'Manage bounty'
				),
			},
			{
				path: '/treasury/grants',
				element: withRouteErrorBoundary(<GrantsPage />, 'Grants tracker'),
			},
			{
				path: '/treasury/grants/:grantId',
				element: withRouteErrorBoundary(
					<GrantDetailPage />,
					'Grant tracker'
				),
			},
			{
				path: '/events',
				element: withRouteErrorBoundary(<EventsPage />, 'Creator events'),
			},
			{
				path: '/auto-invest',
				element: <AutoInvestDashboardPage />,
			},
			{
				// Airdrop claims page for key holders.
				path: '/airdrop-claims',
				element: withRouteErrorBoundary(
					<AirdropClaimsPage />,
					'Airdrop claims'
				),
			},
			{
				path: '/swap/create',
				element: <AtomicSwapCreatePage />,
			},
			{
				path: '/swap/pending',
				element: <AtomicSwapCreatePage />,
			},
			{
				path: '/swaps',
				element: <AtomicSwapCreatePage />,
			},
			{
				path: '/swap/:proposalId',
				element: <AtomicSwapProposalPage />,
			},
			{
				path: '/admin/dashboard',
				element: (
					<AdminTwoFactorGuard>
						{withRouteErrorBoundary(
							<AdminDashboardPage />,
							'Admin dashboard'
						)}
					</AdminTwoFactorGuard>
				),
			},
			{
				// Holder-facing distribution history with combined earnings chart (#1259).
				path: '/distributions',
				element: withRouteErrorBoundary(
					<DistributionsPage />,
					'Distributions'
				),
			},
			{
				// Searchable audit log of privileged admin actions (#1415).
				path: '/admin/audit',
				element: (
					<AdminTwoFactorGuard>
						{withRouteErrorBoundary(<AuditLogPage />, 'Admin audit log')}
					</AdminTwoFactorGuard>
				),
			},
			{
				// Admin review queue for flagged trades (#1326).
				path: '/admin/flagged-trades',
				element: (
					<AdminTwoFactorGuard>
						{withRouteErrorBoundary(
							<FlaggedTradesPage />,
							'Flagged trades'
						)}
					</AdminTwoFactorGuard>
				),
			},
			{
				path: '/admin/referral-holds',
				element: (
					<AdminTwoFactorGuard>
						{withRouteErrorBoundary(
							<ReferralHoldsPage />,
							'Referral holds review'
						)}
					</AdminTwoFactorGuard>
				),
			},
			{
				path: '/admin/login',
				element: <AdminLoginPage />,
			},
			{
				path: '/admin/2fa/setup',
				element: <AdminTwoFactorSetupPage />,
			},
			{
				path: '/admin/2fa/challenge',
				element: <AdminTwoFactorChallengePage />,
			},
			{
				path: '/revenue-distribution',
				element: <RevenueDistributionHistoryPage />,
			},
			{
				// Public platform status page (#1051).
				path: '/status',
				element: <StatusPage />,
			},
			{
				// Public protocol analytics dashboard (#1167).
				path: '/analytics',
				element: withRouteErrorBoundary(
					<ProtocolAnalyticsPage />,
					'Protocol analytics'
				),
			},
			{
				// Emergency redemption page for escape hatch withdrawals (#1320).
				path: '/escape',
				element: withRouteErrorBoundary(
					<EscapeRedeemPage />,
					'Emergency redemption'
				),
			},
			{
				// Global search results page (#1053).
				path: '/search',
				element: <SearchResultsPage />,
			},
			{
				// Developer API key management for integrators and creators (#1322).
				path: '/settings/developer',
				element: <ApiKeysPage />,
			},
			{
				// Public API documentation portal rendered from the OpenAPI spec (#1416).
				path: '/developers/docs',
				element: withRouteErrorBoundary(
					<ApiDocsPage />,
					'API documentation'
				),
			},
			{
				// Social recovery guardians and recovery approvals (#1382).
				path: '/settings/recovery',
				element: withRouteErrorBoundary(
					<GuardiansPage />,
					'Social recovery'
				),
			},
			{
				path: '/settings/recovery/approve',
				element: withRouteErrorBoundary(
					<GuardianApprovePage />,
					'Guardian approvals'
				),
			},
			{
				path: '/settings/notifications',
				element: <NotificationPreferencesPage />,
			},
			{
				path: '/settings/alerts',
				element: <PriceAlertsSettingsPage />,
			},
			{
				path: '/transactions',
				element: <TransactionHistoryPage />,
			},
			{
				path: '*',
				element: <NotFoundPage />,
			},
		],
	},
];
