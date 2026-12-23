import { env } from '@/utils/env.utils';

/** Stellar / Soroban native asset precision: 1 XLM = 10^7 stroops. */
export const STROOPS_PER_XLM = 10_000_000;

/** Stellar network identifiers used by the app and `VITE_STELLAR_NETWORK`. */
export type StellarNetwork = 'mainnet' | 'testnet';

/** Network segment used by Stellar Expert. Mainnet is called `public` there. */
export type StellarExpertNetwork = 'public' | 'testnet';

const STELLAR_EXPERT_BASE_URL = 'https://stellar.expert/explorer';

/** Maps an app network to the matching Stellar Expert network segment. */
export function toStellarExpertNetwork(
	network: StellarNetwork
): StellarExpertNetwork {
	return network === 'mainnet' ? 'public' : 'testnet';
}

type StellarExpertResource = 'tx' | 'account' | 'contract' | 'ledger';

/**
 * Single place that builds Stellar Expert URLs (#1562).
 *
 * Defaults to `VITE_STELLAR_NETWORK`, so every link follows the configured
 * network. Pass `network` only when a link must target another network.
 */
function buildStellarExpertUrl(
	resource: StellarExpertResource,
	id: string | number,
	network: StellarNetwork = env.VITE_STELLAR_NETWORK
): string {
	const explorerNetwork = toStellarExpertNetwork(network);
	return `${STELLAR_EXPERT_BASE_URL}/${explorerNetwork}/${resource}/${encodeURIComponent(String(id))}`;
}

/**
 * Builds a Stellar Expert transaction explorer URL.
 *
 * @param txHash  - The full transaction hash.
 * @param network - Optional network override; defaults to `VITE_STELLAR_NETWORK`.
 * @returns The full Stellar Expert URL for the transaction.
 */
export function buildStellarExpertTxUrl(
	txHash: string,
	network?: StellarNetwork
): string {
	return buildStellarExpertUrl('tx', txHash, network);
}

/**
 * Builds a Stellar Expert account explorer URL.
 *
 * @param address - The account (wallet) public key.
 * @param network - Optional network override; defaults to `VITE_STELLAR_NETWORK`.
 * @returns The full Stellar Expert URL for the account.
 */
export function buildStellarExpertAccountUrl(
	address: string,
	network?: StellarNetwork
): string {
	return buildStellarExpertUrl('account', address, network);
}

/**
 * Builds a Stellar Expert contract explorer URL.
 *
 * @param contractId - The Soroban contract id (starts with `C`).
 * @param network    - Optional network override; defaults to `VITE_STELLAR_NETWORK`.
 * @returns The full Stellar Expert URL for the contract.
 */
export function buildStellarExpertContractUrl(
	contractId: string,
	network?: StellarNetwork
): string {
	return buildStellarExpertUrl('contract', contractId, network);
}

/**
 * Builds a Stellar Expert ledger explorer URL.
 *
 * @param sequence - The ledger sequence number.
 * @param network  - Optional network override; defaults to `VITE_STELLAR_NETWORK`.
 * @returns The full Stellar Expert URL for the ledger.
 */
export function buildStellarExpertLedgerUrl(
	sequence: number | string,
	network?: StellarNetwork
): string {
	return buildStellarExpertUrl('ledger', sequence, network);
}

/**
 * Truncates a transaction hash for display purposes.
 *
 * @param txHash    - The full transaction hash.
 * @param prefixLen - Number of leading characters to keep (default 8).
 * @param suffixLen - Number of trailing characters to keep (default 6).
 * @returns A truncated string like `0x1a2b3c…ef1234`.
 */
export function truncateTxHash(
	txHash: string,
	prefixLen = 8,
	suffixLen = 6
): string {
	if (txHash.length <= prefixLen + suffixLen + 1) return txHash;
	return `${txHash.slice(0, prefixLen)}…${txHash.slice(-suffixLen)}`;
}
