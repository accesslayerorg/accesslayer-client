export interface NavLinkItem {
	label: string;
	href: string;
	external: boolean;
}

export const navLinks: NavLinkItem[] = [
	{ label: 'Marketplace', href: '/marketplace', external: false },
	{ label: 'Discover', href: '/discovery', external: false },
	{ label: 'Collections', href: '/collections', external: false },
	{ label: 'Screener', href: '/screener', external: false },
	{ label: 'Status', href: '/status', external: false },
	{ label: 'Borrow', href: '/borrow', external: false },
	{ label: 'About', href: '/about', external: false },
	{
		label: 'GitHub',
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
