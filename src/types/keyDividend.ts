/**
 * Key dividend declaration types (#1657).
 *
 * A creator declares a dividend pool for one creator key. The pool is split
 * pro-rata across the wallets currently holding that key, weighted by the
 * number of keys each wallet holds.
 */

export interface DividendHolderPreviewEntry {
	walletAddress: string;
	displayName: string;
	keyCount: number;
	/** Fraction of the dividend pool allocated to this holder (0–1). */
	share: number;
	/** Estimated amount allocated to this holder, in the dividend token. */
	estimatedAmount: number;
}

export interface DividendHolderSummary {
	/** Number of wallets holding at least one key. */
	totalHolders: number;
	/** Total keys held by eligible holders. */
	totalKeys: number;
	/** Pool amount divided evenly across eligible holders. */
	averageShare: number;
}

export type DividendTokenCode = 'XLM' | 'USDC' | 'EURC' | 'WETH';

export interface DeclareDividendRequest {
	/** Total dividend pool, in the selected token's units. */
	total_amount: number;
	token: DividendTokenCode;
	wallet?: string;
}

export interface DeclareDividendRecord {
	dividendId: string;
	keyId: string;
	totalAmount: number;
	token: DividendTokenCode;
	holderCount: number;
	createdAt: number;
	transactionHash: string;
}

export interface DeclareDividendResult {
	success: true;
	dividendId: string;
	transactionHash: string;
	hash: string;
	explorerUrl: string;
	record: DeclareDividendRecord;
}
