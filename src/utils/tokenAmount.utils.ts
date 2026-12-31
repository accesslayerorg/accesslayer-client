/** Exact token amount helpers for seven-decimal Stellar assets. */
export const TOKEN_DECIMALS = 7;
export const STROOPS_PER_TOKEN = 10_000_000n;

const TOKEN_AMOUNT_PATTERN = /^\d+(?:\.(\d+))?$/;

export function parseTokenAmount(input: string): bigint | null {
	const match = TOKEN_AMOUNT_PATTERN.exec(input.trim());
	if (!match || (match[1]?.length ?? 0) > TOKEN_DECIMALS) return null;
	const [whole, fraction = ''] = input.trim().split('.');
	return BigInt(whole) * STROOPS_PER_TOKEN + BigInt(fraction.padEnd(TOKEN_DECIMALS, '0') || '0');
}

export function formatTokenAmount(stroops: bigint): string {
	const whole = stroops / STROOPS_PER_TOKEN;
	const fraction = (stroops % STROOPS_PER_TOKEN)
		.toString()
		.padStart(TOKEN_DECIMALS, '0')
		.replace(/0+$/, '');
	return fraction ? `${whole}.${fraction}` : whole.toString();
}
