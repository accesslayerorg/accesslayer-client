/** Fixture API data for the Playwright smoke tests (#1529). */

export const E2E_WALLET_ADDRESS = '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266';

export const CREATOR_FIXTURES = [
	{
		id: 'e2e-lena',
		title: 'Lena Markov',
		description: 'Digital artist and illustrator.',
		price: 12.4,
		priceStroops: 124_000_000,
		instructorId: 'lenamarkov',
		category: 'Art',
		level: 'INTERMEDIATE',
		isVerified: true,
		change24h: 8.2,
		volume24h: 30,
		creatorShareSupply: 214,
	},
	{
		id: 'e2e-dario',
		title: 'Dario Fuentes',
		description: 'Music producer and beatmaker.',
		price: 6.8,
		priceStroops: 68_000_000,
		instructorId: 'dariofuentes',
		category: 'Music',
		level: 'BEGINNER',
		isVerified: false,
		change24h: -2.5,
		volume24h: 20,
		creatorShareSupply: 89,
	},
	{
		id: 'e2e-nour',
		title: 'Nour Al-Rashid',
		description: 'Independent filmmaker.',
		price: 22,
		priceStroops: 220_000_000,
		instructorId: 'nour.film',
		category: 'Film',
		level: 'ADVANCED',
		isVerified: true,
		change24h: 14.7,
		volume24h: 10,
		creatorShareSupply: 401,
	},
] as const;

export const LEADERBOARD_FIXTURES = CREATOR_FIXTURES.map((creator, index) => ({
	rank: index + 1,
	id: creator.id,
	title: creator.title,
	price: creator.price,
	volume24h: creator.volume24h,
	volume7d: creator.volume24h * 5,
	change24h: creator.change24h,
	totalVolume: creator.volume24h * 20,
}));
