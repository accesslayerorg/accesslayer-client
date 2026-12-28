import { safeLocalStorage } from '@/lib/storage';

export interface CommunityPollOption {
	id: string;
	label: string;
}

export interface CommunityPoll {
	id: string;
	keyId: string;
	creatorAddress: string;
	question: string;
	options: CommunityPollOption[];
	/** Map from normalized wallet address to selected option id. */
	votesByWallet: Record<string, string>;
	createdAt: number;
	endsAt: number;
}

export interface CreatePollInput {
	question: string;
	options: string[];
	durationHours: number;
}

export interface PollOptionTally {
	id: string;
	label: string;
	votes: number;
	percentage: number;
	isWinner: boolean;
	isSelected: boolean;
}

export interface PollTallySummary {
	totalVotes: number;
	closed: boolean;
	viewerChoiceId: string | null;
	options: PollOptionTally[];
}

export const MIN_POLL_OPTIONS = 2;
export const MAX_POLL_OPTIONS = 4;

export const POLL_DURATION_PRESETS: ReadonlyArray<{
	label: string;
	hours: number;
}> = [
	{ label: '24 hours', hours: 24 },
	{ label: '3 days', hours: 72 },
	{ label: '7 days', hours: 168 },
];

export function normalizeWalletKey(wallet: string): string {
	return wallet.trim().toLowerCase();
}

export function isPollClosed(
	poll: CommunityPoll,
	now: number = Date.now()
): boolean {
	return now >= poll.endsAt;
}

export function validateCreatePollInput(input: CreatePollInput): {
	valid: boolean;
	error?: string;
	normalizedQuestion: string;
	normalizedOptions: string[];
} {
	const normalizedQuestion = input.question.trim();
	const normalizedOptions = input.options
		.map(opt => opt.trim())
		.filter(opt => opt.length > 0);

	if (!normalizedQuestion) {
		return {
			valid: false,
			error: 'Please enter a poll question.',
			normalizedQuestion,
			normalizedOptions,
		};
	}

	if (normalizedOptions.length < MIN_POLL_OPTIONS) {
		return {
			valid: false,
			error: `Please provide at least ${MIN_POLL_OPTIONS} options.`,
			normalizedQuestion,
			normalizedOptions,
		};
	}

	if (normalizedOptions.length > MAX_POLL_OPTIONS) {
		return {
			valid: false,
			error: `A poll can have at most ${MAX_POLL_OPTIONS} options.`,
			normalizedQuestion,
			normalizedOptions,
		};
	}

	const uniqueLower = new Set(normalizedOptions.map(opt => opt.toLowerCase()));
	if (uniqueLower.size !== normalizedOptions.length) {
		return {
			valid: false,
			error: 'Poll options must be distinct.',
			normalizedQuestion,
			normalizedOptions,
		};
	}

	if (!Number.isFinite(input.durationHours) || input.durationHours <= 0) {
		return {
			valid: false,
			error: 'Please select a valid poll duration.',
			normalizedQuestion,
			normalizedOptions,
		};
	}

	return {
		valid: true,
		normalizedQuestion,
		normalizedOptions,
	};
}

export function createCommunityPoll(
	keyId: string,
	creatorAddress: string,
	input: CreatePollInput,
	now: number = Date.now()
): CommunityPoll {
	const check = validateCreatePollInput(input);
	if (!check.valid) {
		throw new Error(check.error ?? 'Invalid poll input');
	}

	const pollId = `poll-${keyId}-${now}-${Math.random().toString(36).slice(2, 8)}`;
	const durationMs = Math.round(input.durationHours * 60 * 60 * 1000);

	return {
		id: pollId,
		keyId,
		creatorAddress,
		question: check.normalizedQuestion,
		options: check.normalizedOptions.map((label, idx) => ({
			id: `opt-${idx + 1}`,
			label,
		})),
		votesByWallet: {},
		createdAt: now,
		endsAt: now + durationMs,
	};
}

export function castPollVote(
	poll: CommunityPoll,
	walletAddress: string,
	optionId: string,
	userHolding: number,
	now: number = Date.now()
): CommunityPoll {
	const walletKey = normalizeWalletKey(walletAddress);
	if (!walletKey || userHolding < 1) {
		throw new Error('Hold at least 1 unit of this key to vote.');
	}
	if (isPollClosed(poll, now)) {
		throw new Error('This poll is closed.');
	}
	if (!poll.options.some(opt => opt.id === optionId)) {
		throw new Error('Invalid poll option.');
	}

	return {
		...poll,
		votesByWallet: {
			...poll.votesByWallet,
			[walletKey]: optionId,
		},
	};
}

export function computePollTallies(
	poll: CommunityPoll,
	viewerWallet?: string | null,
	now: number = Date.now()
): PollTallySummary {
	const counts = new Map<string, number>();
	for (const option of poll.options) {
		counts.set(option.id, 0);
	}

	let totalVotes = 0;
	for (const chosenOptionId of Object.values(poll.votesByWallet)) {
		if (counts.has(chosenOptionId)) {
			counts.set(chosenOptionId, (counts.get(chosenOptionId) ?? 0) + 1);
			totalVotes += 1;
		}
	}

	const closed = isPollClosed(poll, now);
	let maxVotes = 0;
	if (closed && totalVotes > 0) {
		for (const count of counts.values()) {
			if (count > maxVotes) maxVotes = count;
		}
	}

	const normalizedViewer = viewerWallet
		? normalizeWalletKey(viewerWallet)
		: null;
	const viewerChoiceId =
		normalizedViewer && poll.votesByWallet[normalizedViewer]
			? poll.votesByWallet[normalizedViewer]
			: null;

	const options: PollOptionTally[] = poll.options.map(option => {
		const votes = counts.get(option.id) ?? 0;
		const percentage =
			totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
		return {
			id: option.id,
			label: option.label,
			votes,
			percentage,
			isWinner: closed && totalVotes > 0 && votes === maxVotes,
			isSelected: viewerChoiceId === option.id,
		};
	});

	return {
		totalVotes,
		closed,
		viewerChoiceId,
		options,
	};
}

export function formatTimeRemaining(
	endsAt: number,
	now: number = Date.now()
): string {
	const diffMs = endsAt - now;
	if (diffMs <= 0) return 'Ended';

	const totalMinutes = Math.floor(diffMs / 60_000);
	if (totalMinutes < 1) return '< 1m left';

	const days = Math.floor(totalMinutes / (60 * 24));
	const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
	const minutes = totalMinutes % 60;

	if (days > 0) {
		return hours > 0 ? `${days}d ${hours}h left` : `${days}d left`;
	}
	if (hours > 0) {
		return minutes > 0 ? `${hours}h ${minutes}m left` : `${hours}h left`;
	}
	return `${minutes}m left`;
}

function storageKey(keyId: string): string {
	return `accesslayer:community-polls:${keyId}`;
}

export function readStoredPolls(keyId: string): CommunityPoll[] {
	if (!keyId) return [];
	try {
		const raw = safeLocalStorage.getItem(storageKey(keyId));
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? (parsed as CommunityPoll[]) : [];
	} catch {
		return [];
	}
}

export function writeStoredPolls(keyId: string, polls: CommunityPoll[]): void {
	if (!keyId) return;
	safeLocalStorage.setItem(storageKey(keyId), JSON.stringify(polls));
}
