import { useEffect, useState } from 'react';
import { Bookmark } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import WalletStatusChip from '@/components/common/WalletStatusChip';
import NotificationBell from '@/components/common/NotificationBell';
import PendingTransactionsDrawer from '@/components/common/PendingTransactionsDrawer';
import GlobalSearch from '@/components/common/GlobalSearch';
import LanguageSwitcher from '@/components/common/LanguageSwitcher';
import { useProfileStore } from '@/hooks/useProfileStore';
import ThemeToggle from '@/components/common/ThemeToggle';
import { Link } from 'react-router';
import PrefetchLink from '@/components/common/PrefetchLink';
import BatchTradePanel from '@/components/common/BatchTradePanel';
import { useConnectedWallet, useWatchlist } from '@/hooks/useWatchlist';
import CurrencySelector from '@/components/common/CurrencySelector';
import PriceTickerBar from '@/components/ticker/PriceTickerBar';

const navLinks = [
	{ labelKey: 'nav.marketplace', href: '/marketplace', external: false },
	{ labelKey: 'nav.discover', href: '/discovery', external: false },
	{ labelKey: 'nav.status', href: '/status', external: false },
	{ labelKey: 'nav.borrow', href: '/borrow', external: false },
	{ labelKey: 'nav.about', href: '/about', external: false },
	{
		labelKey: 'nav.github',
		href: 'https://github.com/accesslayerorg',
		external: true,
	},
];

export default function Header() {
	const { t } = useTranslation();
	const [scrolled, setScrolled] = useState(false);
	const [batchOpen, setBatchOpen] = useState(false);
	const profile = useProfileStore(state => state.profile);
	const walletKey = useConnectedWallet(state => state.walletKey);
	const watchlistCount = useWatchlist(state =>
		state.getWatchlistCount(walletKey)
	);

	useEffect(() => {
		const onScroll = () => {
			const threshold = window.innerHeight * 0.95 - 72;
			setScrolled(window.scrollY >= threshold);
		};
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	}, []);

	return (
		<header
			className={`header-animate fixed inset-x-0  z-50 transition-all duration-300 ${
				scrolled
					? 'border-b border-black/8 bg-white/80 backdrop-blur-md top-0'
					: 'top-2'
			}`}
		>
			<div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-5">
				{/* Logo */}
				<Link to="/" className="flex items-center gap-2.5 shrink-0">
					<img
						src="/icons/logo.svg"
						alt={t('nav.logoAlt')}
						className={`size-6 sm:size-5 transition-all duration-300 ${scrolled ? 'opacity-60 invert' : 'opacity-70'}`}
					/>
					<span
						className={`hidden font-mono text-[13px] uppercase tracking-[0.08em] sm:inline transition-colors duration-300 ${scrolled ? 'text-gray-700' : 'text-white/70'}`}
					>
						Access Layer
					</span>
				</Link>

				{/* Nav — hidden on mobile (< 768px) because MobileBottomNav handles
				    primary navigation on small viewports.  `md:flex` keeps it
				    visible on tablet and desktop. */}
				<nav className="hidden items-center gap-8 md:flex shrink-0">
					{navLinks.map(link =>
						link.external ? (
							<a
								key={link.href}
								href={link.href}
								target="_blank"
								rel="noopener noreferrer"
								className={`font-jakarta text-sm transition-colors duration-300 ${scrolled ? 'text-gray-500 hover:text-gray-900' : 'text-white/45 hover:text-white/80'}`}
							>
								{t(link.labelKey)}
							</a>
						) : (
							<PrefetchLink
								key={link.href}
								to={link.href}
								className={`font-jakarta text-sm transition-colors duration-300 ${scrolled ? 'text-gray-500 hover:text-gray-900' : 'text-white/45 hover:text-white/80'}`}
							>
								{t(link.labelKey)}
							</PrefetchLink>
						)
					)}
					<PrefetchLink
						to="/watchlist"
						className={`relative inline-flex items-center gap-1.5 font-jakarta text-sm transition-colors duration-300 ${scrolled ? 'text-gray-500 hover:text-gray-900' : 'text-white/45 hover:text-white/80'}`}
						aria-label={t('nav.watchlistAria', { count: watchlistCount })}
					>
						<Bookmark
							className="size-4 text-amber-400/80"
							aria-hidden="true"
						/>
						{t('nav.watchlist')}
						{watchlistCount > 0 && (
							<span
								data-testid="header-watchlist-badge"
								className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[0.65rem] font-bold text-slate-950"
							>
								{watchlistCount}
							</span>
						)}
					</PrefetchLink>
				</nav>

				{/* Global Header Search (#933) */}
				<div className="flex-1 max-w-xs mx-2">
					<GlobalSearch />
				</div>

				{/* Right-side actions: theme toggle (#1284) + notification bell (#720) + wallet status chip (#686).
				    NotificationBell is only rendered when a user profile is available. */}
				<div className="flex items-center gap-2 shrink-0">
					<CurrencySelector scrolled={scrolled} />
					<button
						type="button"
						onClick={() => setBatchOpen(true)}
						className={`rounded-xl border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80 ${scrolled ? '' : ''}`}
					>
						{t('nav.batchTrade')}
					</button>
					<BatchTradePanel open={batchOpen} onOpenChange={setBatchOpen} />
					<LanguageSwitcher
						className={
							scrolled
								? 'text-gray-600 hover:bg-black/5'
								: 'text-white/60 hover:bg-white/10'
						}
					/>
					<ThemeToggle
						className={
							scrolled
								? 'text-gray-600 hover:bg-black/5 hover:text-gray-900'
								: 'text-white/60 hover:text-white/90'
						}
					/>
					<PendingTransactionsDrawer
						className={
							scrolled
								? 'text-gray-600 hover:bg-black/5 hover:text-gray-900'
								: ''
						}
					/>
					{profile && (
						<NotificationBell
							userId={profile.id}
							className={
								scrolled
									? 'text-gray-600 hover:bg-black/5 hover:text-gray-900'
									: ''
							}
						/>
					)}
					<WalletStatusChip />
				</div>
			</div>
			{/* Live price ticker, just below the header (#1483) */}
			<PriceTickerBar />
		</header>
	);
}
