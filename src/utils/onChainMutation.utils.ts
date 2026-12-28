import { buildStellarExpertTxUrl } from '@/constants/stellar';

type HashBearingResult =
	| { hash: string | null | undefined }
	| { txHash: string | null | undefined }
	| { transactionHash: string | null | undefined };

export interface OnChainMutationResult {
	hash: string;
	explorerUrl: string;
}

export function createSimulatedTransactionHash(): string {
	return Array.from({ length: 64 }, () =>
		Math.floor(Math.random() * 16).toString(16)
	).join('');
}

export function requireTransactionHash<T extends HashBearingResult>(
	result: T
): T & OnChainMutationResult {
	const hash =
		'hash' in result
			? result.hash
			: 'txHash' in result
				? result.txHash
				: result.transactionHash;

	if (typeof hash !== 'string' || hash.trim() === '') {
		throw new Error('On-chain mutation resolved without a transaction hash');
	}
	const transactionHash = hash.trim();

	return {
		...result,
		hash: transactionHash,
		explorerUrl: buildStellarExpertTxUrl(transactionHash),
	};
}
