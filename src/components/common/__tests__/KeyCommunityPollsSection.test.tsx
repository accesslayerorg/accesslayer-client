import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { safeLocalStorage } from '@/lib/storage';
import KeyCommunityPollsSection from '@/components/common/KeyCommunityPollsSection';
import {
	castPollVote,
	computePollTallies,
	validateCreatePollInput,
	type CommunityPoll,
} from '@/utils/communityPolls.utils';

vi.mock('wagmi', () => ({
	useAccount: () => ({
		address: undefined,
		isConnected: false,
	}),
}));

const NOW = 1_750_000_000_000;
const CREATOR_WALLET = '0x1111111111111111111111111111111111111111';
const HOLDER_WALLET = '0x2222222222222222222222222222222222222222';
const OTHER_WALLET = '0x3333333333333333333333333333333333333333';

function makeActivePoll(
	votesByWallet: Record<string, string> = {}
): CommunityPoll {
	return {
		id: 'poll-active-1',
		keyId: 'key-1',
		creatorAddress: CREATOR_WALLET,
		question: 'Which topic should we cover next?',
		options: [
			{ id: 'opt-1', label: 'Soroban Security' },
			{ id: 'opt-2', label: 'Bonding Curves' },
			{ id: 'opt-3', label: 'Indexer Tuning' },
		],
		votesByWallet,
		createdAt: NOW - 3_600_000,
		endsAt: NOW + 24 * 3_600_000,
	};
}

function makeClosedPoll(): CommunityPoll {
	return {
		id: 'poll-closed-1',
		keyId: 'key-1',
		creatorAddress: CREATOR_WALLET,
		question: 'Preferred AMA schedule?',
		options: [
			{ id: 'opt-1', label: 'Fridays 15:00 UTC' },
			{ id: 'opt-2', label: 'Sundays 18:00 UTC' },
		],
		votesByWallet: {
			[CREATOR_WALLET.toLowerCase()]: 'opt-1',
			[HOLDER_WALLET.toLowerCase()]: 'opt-1',
			[OTHER_WALLET.toLowerCase()]: 'opt-2',
		},
		createdAt: NOW - 48 * 3_600_000,
		endsAt: NOW - 1_000,
	};
}

describe('KeyCommunityPollsSection (#1655)', () => {
	beforeEach(() => {
		safeLocalStorage.clear();
	});

	it('updates option bars and vote percentages immediately without page reload', () => {
		const activePoll = makeActivePoll({
			[OTHER_WALLET.toLowerCase()]: 'opt-2',
		});

		render(
			<KeyCommunityPollsSection
				keyId="key-1"
				creatorAddress={CREATOR_WALLET}
				userHolding={2}
				connectedWalletAddress={HOLDER_WALLET}
				initialPolls={[activePoll]}
				now={NOW}
			/>
		);

		expect(screen.getByTestId('poll-total-votes-poll-active-1')).toHaveTextContent(
			'1 vote'
		);
		expect(
			screen.getByTestId('poll-bar-poll-active-1-opt-1')
		).toHaveStyle({ width: '0%' });

		fireEvent.click(screen.getByTestId('poll-option-poll-active-1-opt-1'));

		expect(screen.getByTestId('poll-total-votes-poll-active-1')).toHaveTextContent(
			'2 votes'
		);
		expect(
			screen.getByTestId('poll-bar-poll-active-1-opt-1')
		).toHaveStyle({ width: '50%' });
		expect(
			screen.getByTestId('poll-bar-poll-active-1-opt-2')
		).toHaveStyle({ width: '50%' });
	});

	it('restricts voting to wallets holding at least 1 unit of the key', () => {
		const activePoll = makeActivePoll();

		render(
			<KeyCommunityPollsSection
				keyId="key-1"
				creatorAddress={CREATOR_WALLET}
				userHolding={0}
				connectedWalletAddress={HOLDER_WALLET}
				initialPolls={[activePoll]}
				now={NOW}
			/>
		);

		const opt1 = screen.getByTestId('poll-option-poll-active-1-opt-1');
		expect(opt1).toBeDisabled();
		fireEvent.click(opt1);

		expect(screen.getByTestId('poll-total-votes-poll-active-1')).toHaveTextContent(
			'0 votes'
		);
		expect(
			screen.getByText('Hold at least 1 unit of this key to vote', { exact: true })
		).toBeInTheDocument();

		expect(() =>
			castPollVote(activePoll, HOLDER_WALLET, 'opt-1', 0, NOW)
		).toThrow(/at least 1 unit/i);
	});

	it('replaces duplicate vote from the same wallet with the new choice', () => {
		const activePoll = makeActivePoll();

		render(
			<KeyCommunityPollsSection
				keyId="key-1"
				creatorAddress={CREATOR_WALLET}
				userHolding={1}
				connectedWalletAddress={HOLDER_WALLET}
				initialPolls={[activePoll]}
				now={NOW}
			/>
		);

		fireEvent.click(screen.getByTestId('poll-option-poll-active-1-opt-1'));
		expect(screen.getByTestId('poll-total-votes-poll-active-1')).toHaveTextContent(
			'1 vote'
		);
		expect(
			screen.getByTestId('poll-bar-poll-active-1-opt-1')
		).toHaveStyle({ width: '100%' });

		// Change vote from the same wallet -> total remains 1, percentages shift cleanly.
		fireEvent.click(screen.getByTestId('poll-option-poll-active-1-opt-3'));
		expect(screen.getByTestId('poll-total-votes-poll-active-1')).toHaveTextContent(
			'1 vote'
		);
		expect(
			screen.getByTestId('poll-bar-poll-active-1-opt-1')
		).toHaveStyle({ width: '0%' });
		expect(
			screen.getByTestId('poll-bar-poll-active-1-opt-3')
		).toHaveStyle({ width: '100%' });
	});

	it('displays accurate final percentages with winner highlighted on closed polls', () => {
		const closedPoll = makeClosedPoll();
		const summary = computePollTallies(closedPoll, HOLDER_WALLET, NOW);
		expect(summary.closed).toBe(true);
		expect(summary.totalVotes).toBe(3);
		expect(summary.options[0].percentage).toBe(67);
		expect(summary.options[0].isWinner).toBe(true);
		expect(summary.options[1].percentage).toBe(33);
		expect(summary.options[1].isWinner).toBe(false);

		render(
			<KeyCommunityPollsSection
				keyId="key-1"
				creatorAddress={CREATOR_WALLET}
				userHolding={1}
				connectedWalletAddress={HOLDER_WALLET}
				initialPolls={[closedPoll]}
				now={NOW}
			/>
		);

		const winningBtn = screen.getByTestId('poll-option-poll-closed-1-opt-1');
		const losingBtn = screen.getByTestId('poll-option-poll-closed-1-opt-2');
		expect(winningBtn).toHaveAttribute('data-winner', 'true');
		expect(losingBtn).toHaveAttribute('data-winner', 'false');
		expect(winningBtn).toBeDisabled();
		expect(screen.getByText('Winner')).toBeInTheDocument();
		expect(screen.getByText('67% (2)')).toBeInTheDocument();
		expect(screen.getByText('33% (1)')).toBeInTheDocument();
	});

	it('validates at least 2 options in Create Poll modal and publishes new poll', () => {
		expect(
			validateCreatePollInput({
				question: 'Next workshop?',
				options: ['Only one', '   '],
				durationHours: 24,
			}).valid
		).toBe(false);

		render(
			<KeyCommunityPollsSection
				keyId="key-1"
				creatorAddress={CREATOR_WALLET}
				userHolding={5}
				connectedWalletAddress={CREATOR_WALLET}
				isCreatorOverride
				initialPolls={[]}
				now={NOW}
			/>
		);

		fireEvent.click(screen.getByRole('button', { name: /create poll/i }));

		fireEvent.change(screen.getByLabelText(/question/i), {
			target: { value: 'Next holder perk?' },
		});
		fireEvent.change(screen.getByLabelText('Option 1'), {
			target: { value: 'Private Discord' },
		});
		// Leave Option 2 blank -> must fail validation.
		fireEvent.click(screen.getByRole('button', { name: /publish poll/i }));
		expect(screen.getByRole('alert')).toHaveTextContent(/at least 2 options/i);

		// Fill Option 2 and add Option 3 -> publishes successfully.
		fireEvent.change(screen.getByLabelText('Option 2'), {
			target: { value: 'Monthly Office Hours' },
		});
		fireEvent.click(screen.getByRole('button', { name: /add option/i }));
		fireEvent.change(screen.getByLabelText('Option 3'), {
			target: { value: 'Early Beta Access' },
		});
		fireEvent.click(screen.getByRole('button', { name: /publish poll/i }));

		expect(screen.getByText('Next holder perk?')).toBeInTheDocument();
		expect(screen.getByText('Private Discord')).toBeInTheDocument();
		expect(screen.getByText('Monthly Office Hours')).toBeInTheDocument();
		expect(screen.getByText('Early Beta Access')).toBeInTheDocument();
	});
});
