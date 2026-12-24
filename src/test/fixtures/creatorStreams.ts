import type { EarningsStream } from '@/types/stream';
import { buildStellarExpertTxUrl } from '@/constants/stellar';

export const creatorAddress =
	'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

export const withdrawalTxHash =
	'4f5e1d3c7b9a2f6e8d0c1a3b5f7e9d2c4a6b8f0e1d3c5a7b9e2f4d6c8a0b1e3f';

export const apiStreamFixture: EarningsStream = {
	id: 'stream-live-1',
	creatorAddress,
	keyId: 'key-live-1',
	keySymbol: 'LIVE',
	keyName: 'Live Creator Stream',
	fundedAmount: 1200,
	withdrawnAmount: 200,
	ratePerSecond: 0.0001,
	startTime: Date.parse('2026-01-01T00:00:00.000Z'),
	stopTime: Date.parse('2027-01-01T00:00:00.000Z'),
	lastWithdrawalTime: Date.parse('2026-02-01T00:00:00.000Z'),
	isPaused: false,
	withdrawals: [
		{
			id: 'withdrawal-live-1',
			txHash: withdrawalTxHash,
			amountXlm: 200,
			feeXlm: 1,
			netAmountXlm: 199,
			timestamp: '2026-02-01T00:00:00.000Z',
			explorerUrl: buildStellarExpertTxUrl(withdrawalTxHash),
		},
	],
};

export const contractStreamFixture = {
	id: apiStreamFixture.id,
	creator_address: creatorAddress,
	key_id: apiStreamFixture.keyId,
	funded_amount: 1500,
	withdrawn_amount: 250,
	rate_per_second: 0.0002,
	start_time: '2026-01-01T00:00:00.000Z',
	stop_time: '2027-01-01T00:00:00.000Z',
	last_withdrawal_time: '2026-03-01T00:00:00.000Z',
	is_paused: false,
	withdrawals: [],
};

export const apiWithdrawalFixture = {
	id: 'withdrawal-live-2',
	txHash: withdrawalTxHash,
	amountXlm: 100,
	feeXlm: 0.5,
	netAmountXlm: 99.5,
	timestamp: '2026-03-02T00:00:00.000Z',
};
