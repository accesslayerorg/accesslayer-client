import { computeRemainingUnlockSeconds } from './lockupCountdown.utils';

export interface LockedStakingPosition {
	amount: number;
	boostRate: number;
	lockExpiry: number | string;
	penaltyBps: number;
}

export interface EarlyExitPreview {
	penaltyAmount: number;
	netReturned: number;
}

export function getLockExpiryCountdown(lockExpiry: number | string | null | undefined): number {
	return computeRemainingUnlockSeconds(lockExpiry);
}

export function previewEarlyExit(position: Pick<LockedStakingPosition, 'amount' | 'penaltyBps'>): EarlyExitPreview {
	if (!Number.isFinite(position.amount) || position.amount < 0) {
		throw new RangeError('amount must be non-negative');
	}
	if (!Number.isFinite(position.penaltyBps) || position.penaltyBps < 0 || position.penaltyBps > 10_000) {
		throw new RangeError('penaltyBps must be between 0 and 10000');
	}
	const penaltyAmount = (position.amount * position.penaltyBps) / 10_000;
	return { penaltyAmount, netReturned: position.amount - penaltyAmount };
}

export function canStandardUnstake(lockExpiry: number | string | null | undefined): boolean {
	return getLockExpiryCountdown(lockExpiry) === 0;
}
