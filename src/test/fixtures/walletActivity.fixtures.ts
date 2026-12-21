/** Test-only wallet activity records (moved out of production code, #1527). */
import type { WalletActivityTrade } from '@/services/walletActivity.service';

const NOW = Date.now();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const WALLET_ACTIVITY_FIXTURES: WalletActivityTrade[] = [
	{
		id: 'act-001',
		type: 'buy',
		creatorId: 'creator-alpha',
		creatorHandle: 'Alpha Key',
		amount: 5,
		price: 0.08,
		timestamp: NOW - 10 * MINUTE,
		txHash:
			'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2',
		status: 'completed',
	},
	{
		id: 'act-002',
		type: 'stake',
		creatorId: 'creator-beta',
		creatorHandle: 'Beta Key',
		amount: 10,
		timestamp: NOW - 45 * MINUTE,
		txHash:
			'b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3',
		status: 'completed',
	},
	{
		id: 'act-003',
		type: 'governance_vote',
		creatorId: 'creator-gamma',
		creatorHandle: 'Gamma Key',
		timestamp: NOW - 2 * HOUR,
		txHash:
			'c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4',
		status: 'completed',
		proposalId: 'prop-42',
		voteChoice: 'for',
	},
	{
		id: 'act-004',
		type: 'claim',
		creatorId: 'creator-delta',
		creatorHandle: 'Delta Key',
		price: 2.5,
		timestamp: NOW - 5 * HOUR,
		txHash:
			'd4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5',
		status: 'completed',
	},
	{
		id: 'act-005',
		type: 'sell',
		creatorId: 'creator-alpha',
		creatorHandle: 'Alpha Key',
		amount: 2,
		price: 0.12,
		timestamp: NOW - 1 * DAY,
		txHash:
			'e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6',
		status: 'completed',
	},
	{
		id: 'act-006',
		type: 'unstake',
		creatorId: 'creator-beta',
		creatorHandle: 'Beta Key',
		amount: 3,
		timestamp: NOW - 2 * DAY,
		txHash:
			'f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1',
		status: 'completed',
	},
	{
		id: 'act-007',
		type: 'buy',
		creatorId: 'creator-epsilon',
		creatorHandle: 'Epsilon Key',
		amount: 1,
		price: 0.25,
		timestamp: NOW - 3 * DAY,
		txHash:
			'a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8',
		status: 'completed',
	},
	{
		id: 'act-008',
		type: 'governance_vote',
		creatorId: 'creator-gamma',
		creatorHandle: 'Gamma Key',
		timestamp: NOW - 4 * DAY,
		txHash:
			'b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9',
		status: 'completed',
		proposalId: 'prop-38',
		voteChoice: 'against',
	},
	{
		id: 'act-009',
		type: 'claim',
		creatorId: 'creator-alpha',
		creatorHandle: 'Alpha Key',
		price: 1.2,
		timestamp: NOW - 5 * DAY,
		txHash:
			'c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0',
		status: 'completed',
	},
	{
		id: 'act-010',
		type: 'stake',
		creatorId: 'creator-epsilon',
		creatorHandle: 'Epsilon Key',
		amount: 5,
		timestamp: NOW - 6 * DAY,
		txHash:
			'd0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1',
		status: 'completed',
	},
	// Page 2 entries — only shown after infinite scroll load
	{
		id: 'act-011',
		type: 'sell',
		creatorId: 'creator-delta',
		creatorHandle: 'Delta Key',
		amount: 4,
		price: 0.09,
		timestamp: NOW - 7 * DAY,
		txHash:
			'e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2',
		status: 'completed',
	},
	{
		id: 'act-012',
		type: 'governance_vote',
		creatorId: 'creator-beta',
		creatorHandle: 'Beta Key',
		timestamp: NOW - 8 * DAY,
		txHash:
			'f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7b8c9d0e1f2a7',
		status: 'completed',
		proposalId: 'prop-35',
		voteChoice: 'abstain',
	},
];
