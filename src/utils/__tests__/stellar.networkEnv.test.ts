import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StellarNetwork } from '@/constants/stellar';

// Mutable copy of the validated env so a test can change the configured
// network and prove the helpers read it at call time (#1562).
const { mockEnv } = vi.hoisted(() => ({
	mockEnv: { VITE_STELLAR_NETWORK: 'testnet' as StellarNetwork },
}));

vi.mock('@/utils/env.utils', () => ({ env: mockEnv }));

import {
	buildStellarExpertAccountUrl,
	buildStellarExpertContractUrl,
	buildStellarExpertLedgerUrl,
	buildStellarExpertTxUrl,
} from '@/constants/stellar';

const ACCOUNT = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const CONTRACT = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM';

describe('explorer helpers read VITE_STELLAR_NETWORK at call time', () => {
	beforeEach(() => {
		mockEnv.VITE_STELLAR_NETWORK = 'testnet';
	});

	it('uses the public network when VITE_STELLAR_NETWORK changes to mainnet', () => {
		mockEnv.VITE_STELLAR_NETWORK = 'mainnet';

		expect(buildStellarExpertTxUrl('abc123')).toBe(
			'https://stellar.expert/explorer/public/tx/abc123'
		);
		expect(buildStellarExpertAccountUrl(ACCOUNT)).toBe(
			`https://stellar.expert/explorer/public/account/${ACCOUNT}`
		);
		expect(buildStellarExpertContractUrl(CONTRACT)).toBe(
			`https://stellar.expert/explorer/public/contract/${CONTRACT}`
		);
		expect(buildStellarExpertLedgerUrl(42)).toBe(
			'https://stellar.expert/explorer/public/ledger/42'
		);
	});

	it('uses testnet when VITE_STELLAR_NETWORK changes back to testnet', () => {
		mockEnv.VITE_STELLAR_NETWORK = 'testnet';

		expect(buildStellarExpertTxUrl('abc123')).toBe(
			'https://stellar.expert/explorer/testnet/tx/abc123'
		);
		expect(buildStellarExpertAccountUrl(ACCOUNT)).toBe(
			`https://stellar.expert/explorer/testnet/account/${ACCOUNT}`
		);
		expect(buildStellarExpertContractUrl(CONTRACT)).toBe(
			`https://stellar.expert/explorer/testnet/contract/${CONTRACT}`
		);
		expect(buildStellarExpertLedgerUrl(42)).toBe(
			'https://stellar.expert/explorer/testnet/ledger/42'
		);
	});

	it('follows a change made between two calls without a module reload', () => {
		mockEnv.VITE_STELLAR_NETWORK = 'testnet';
		const testnetUrl = buildStellarExpertTxUrl('abc123');

		mockEnv.VITE_STELLAR_NETWORK = 'mainnet';
		const mainnetUrl = buildStellarExpertTxUrl('abc123');

		expect(testnetUrl).toContain('/testnet/');
		expect(mainnetUrl).toContain('/public/');
		expect(testnetUrl).not.toBe(mainnetUrl);
	});
});
