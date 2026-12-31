import { describe, expect, it } from 'vitest';
import {
	buildStellarExpertAccountUrl,
	buildStellarExpertContractUrl,
	buildStellarExpertLedgerUrl,
	buildStellarExpertTxUrl,
	toStellarExpertNetwork,
	truncateTxHash,
} from '@/constants/stellar';

const TX_HASH =
	'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890';

describe('toStellarExpertNetwork', () => {
	it('maps mainnet to the public Stellar Expert network', () => {
		expect(toStellarExpertNetwork('mainnet')).toBe('public');
	});

	it('maps testnet to the testnet Stellar Expert network', () => {
		expect(toStellarExpertNetwork('testnet')).toBe('testnet');
	});
});

describe('buildStellarExpertTxUrl', () => {
	it('builds a testnet explorer URL', () => {
		const url = buildStellarExpertTxUrl(TX_HASH, 'testnet');

		expect(url).toBe(`https://stellar.expert/explorer/testnet/tx/${TX_HASH}`);
	});

	it('builds a public explorer URL for mainnet', () => {
		const url = buildStellarExpertTxUrl(TX_HASH, 'mainnet');

		expect(url).toBe(`https://stellar.expert/explorer/public/tx/${TX_HASH}`);
	});

	it('defaults to the network from VITE_STELLAR_NETWORK', () => {
		expect(buildStellarExpertTxUrl(TX_HASH)).toBe(
			buildStellarExpertTxUrl(TX_HASH, 'testnet')
		);
	});

	it('correctly distinguishes public from testnet URLs', () => {
		const txHash = 'abc123';
		expect(buildStellarExpertTxUrl(txHash, 'mainnet')).toContain('/public/');
		expect(buildStellarExpertTxUrl(txHash, 'testnet')).toContain('/testnet/');
		expect(buildStellarExpertTxUrl(txHash, 'mainnet')).not.toContain(
			'/testnet/'
		);
		expect(buildStellarExpertTxUrl(txHash, 'testnet')).not.toContain(
			'/public/'
		);
	});

	it('includes the full tx hash in the URL', () => {
		const txHash = 'uniquetxhash123456';
		const url = buildStellarExpertTxUrl(txHash, 'testnet');
		expect(url).toContain(txHash);
	});
});

describe('buildStellarExpertAccountUrl', () => {
	const address = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

	it('builds a testnet account URL', () => {
		expect(buildStellarExpertAccountUrl(address, 'testnet')).toBe(
			`https://stellar.expert/explorer/testnet/account/${address}`
		);
	});

	it('builds a public account URL for mainnet', () => {
		expect(buildStellarExpertAccountUrl(address, 'mainnet')).toBe(
			`https://stellar.expert/explorer/public/account/${address}`
		);
	});
});

describe('buildStellarExpertContractUrl', () => {
	const contractId =
		'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM';

	it('builds a testnet contract URL', () => {
		expect(buildStellarExpertContractUrl(contractId, 'testnet')).toBe(
			`https://stellar.expert/explorer/testnet/contract/${contractId}`
		);
	});

	it('builds a public contract URL for mainnet', () => {
		expect(buildStellarExpertContractUrl(contractId, 'mainnet')).toBe(
			`https://stellar.expert/explorer/public/contract/${contractId}`
		);
	});

	it('uses the same helper shape as account links', () => {
		const mainnetAccount = buildStellarExpertAccountUrl(
			contractId,
			'mainnet'
		);
		const mainnetContract = buildStellarExpertContractUrl(
			contractId,
			'mainnet'
		);
		expect(mainnetContract.replace('/contract/', '/account/')).toBe(
			mainnetAccount
		);
	});
});

describe('buildStellarExpertLedgerUrl', () => {
	it('builds a testnet ledger URL', () => {
		expect(buildStellarExpertLedgerUrl(123456, 'testnet')).toBe(
			'https://stellar.expert/explorer/testnet/ledger/123456'
		);
	});

	it('builds a public ledger URL for mainnet', () => {
		expect(buildStellarExpertLedgerUrl('123456', 'mainnet')).toBe(
			'https://stellar.expert/explorer/public/ledger/123456'
		);
	});
});

describe('truncateTxHash', () => {
	const fullHash =
		'0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890';

	it('truncates a long hash with default prefix and suffix lengths', () => {
		const result = truncateTxHash(fullHash);

		expect(result).toBe('0xabcdef…567890');
	});

	it('uses 8 prefix chars and 6 suffix chars by default', () => {
		const result = truncateTxHash(fullHash);

		// First 8 chars: '0xabcdef'
		expect(result.startsWith('0xabcdef')).toBe(true);
		// Last 6 chars: '567890'
		expect(result.endsWith('567890')).toBe(true);
		// Has ellipsis separator
		expect(result).toContain('…');
	});

	it('respects custom prefix length', () => {
		const result = truncateTxHash(fullHash, 4, 4);

		expect(result).toBe('0xab…7890');
	});

	it('respects custom suffix length', () => {
		const result = truncateTxHash(fullHash, 6, 8);

		// First 6 chars: '0xabcd'
		expect(result.startsWith('0xabcd')).toBe(true);
		// Last 8 chars of fullHash
		expect(result.endsWith(fullHash.slice(-8))).toBe(true);
		expect(result).toContain('…');
	});

	it('returns hash unchanged when it is short enough', () => {
		const shortHash = '0xabc123';
		const result = truncateTxHash(shortHash);

		// Hash length (8) ≤ prefixLen(8) + suffixLen(6) + 1 = 15
		expect(result).toBe(shortHash);
	});

	it('handles hashes without 0x prefix', () => {
		const hash =
			'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890';
		const result = truncateTxHash(hash);

		expect(result).toBe('abcdef12…567890');
	});
});
