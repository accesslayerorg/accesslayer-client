export interface NavLinkItem {
	label: string;
	href: string;
	external: boolean;
}

export interface TranslatedNavLinkItem extends NavLinkItem {
	labelKey: string;
}

export const navLinks: TranslatedNavLinkItem[] = [
	{
		label: 'Marketplace',
		labelKey: 'nav.marketplace',
		href: '/marketplace',
		external: false,
	},
	{
		label: 'Discover',
		labelKey: 'nav.discover',
		href: '/discovery',
		external: false,
	},
	{
		label: 'Collections',
		labelKey: 'nav.collections',
		href: '/collections',
		external: false,
	},
	{
		label: 'Screener',
		labelKey: 'nav.screener',
		href: '/screener',
		external: false,
	},
	{
		label: 'Status',
		labelKey: 'nav.status',
		href: '/status',
		external: false,
	},
	{
		label: 'Borrow',
		labelKey: 'nav.borrow',
		href: '/borrow',
		external: false,
	},
	{ label: 'About', labelKey: 'nav.about', href: '/about', external: false },
	{
		label: 'GitHub',
		labelKey: 'nav.github',
		href: 'https://github.com/accesslayerorg',
		external: true,
	},
];

export const footerLinks: NavLinkItem[] = [
	{ label: 'Marketplace', href: '/marketplace', external: false },
	{ label: 'Collections', href: '/collections', external: false },
	{ label: 'Screener', href: '/screener', external: false },
	{ label: 'Backtest', href: '/tools/backtest', external: false },
	{ label: 'Status', href: '/status', external: false },
	{ label: 'About', href: '/about', external: false },
	{ label: 'GitHub', href: 'https://github.com/accesslayerorg', external: true },
	{ label: 'Telegram', href: 'https://t.me/c/accesslayerorg/', external: true },
];
