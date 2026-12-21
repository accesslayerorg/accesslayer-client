/** Test-only deployed creator keys (moved out of production code, #1527). */
import type { DeployedCreatorKey } from '@/services/creatorKey.service';

const DEFAULT_XLM_USD = 0.12;

export const DEPLOYED_KEY_FIXTURES: DeployedCreatorKey[] = [
	{
		id: 'key-dev-1',
		creatorAddress: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
		contractAddress: '0xCC84b39F93f5451D4e3fC69F65E47c0a96a4B9B1',
		metadata: {
			name: 'Rivers Access Key',
			symbol: 'RIVER',
			description:
				'Primary creator key providing gated community access and tiered token perks.',
			imageUri:
				'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150',
		},
		config: {
			spreadBps: 500, // 5.0%
			cooldownSeconds: 300, // 5 minutes
			holdingCap: 50,
		},
		analytics: {
			holderCount: 142,
			volumeXlm: 48200,
			volumeUsd: Math.round(48200 * DEFAULT_XLM_USD * 100) / 100,
			tradeCount: 1240,
			currentPriceXlm: 12.5,
			currentPriceUsd: Math.round(12.5 * DEFAULT_XLM_USD * 100) / 100,
		},
		deployedAt: Date.now() - 30 * 24 * 3600 * 1000,
	},
	{
		id: 'key-dev-2',
		creatorAddress: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
		contractAddress: '0x17A6349D6864fa91A803B5658e4D19Ac9e273397',
		metadata: {
			name: 'Rivers Alpha Pass',
			symbol: 'RALPHA',
			description:
				'Exclusive key for research notes, strategy alpha, and governance participation.',
			imageUri:
				'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=150',
		},
		config: {
			spreadBps: 300, // 3.0%
			cooldownSeconds: 600, // 10 minutes
			holdingCap: 20,
		},
		analytics: {
			holderCount: 89,
			volumeXlm: 27600,
			volumeUsd: Math.round(27600 * DEFAULT_XLM_USD * 100) / 100,
			tradeCount: 630,
			currentPriceXlm: 35.0,
			currentPriceUsd: Math.round(35.0 * DEFAULT_XLM_USD * 100) / 100,
		},
		deployedAt: Date.now() - 15 * 24 * 3600 * 1000,
	},
	{
		id: 'key-dev-3',
		creatorAddress: '0x70997970c51812dc3a010c7d01b50e0d17dc79c8',
		contractAddress: '0x88B13B566c5B537b0c79B2b6B8084aBca7d75D35',
		metadata: {
			name: 'Chen Dev Key',
			symbol: 'CHEN',
			description:
				'Engineering ecosystem key granting access to SDK repos and tooling demos.',
			imageUri:
				'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=150',
		},
		config: {
			spreadBps: 400, // 4.0%
			cooldownSeconds: 120, // 2 minutes
			holdingCap: 100,
		},
		analytics: {
			holderCount: 320,
			volumeXlm: 94000,
			volumeUsd: Math.round(94000 * DEFAULT_XLM_USD * 100) / 100,
			tradeCount: 2890,
			currentPriceXlm: 18.0,
			currentPriceUsd: Math.round(18.0 * DEFAULT_XLM_USD * 100) / 100,
		},
		deployedAt: Date.now() - 45 * 24 * 3600 * 1000,
	},
];
