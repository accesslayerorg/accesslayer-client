import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (err: unknown): boolean =>
			err !== null &&
			typeof err === 'object' &&
			(err as Record<string, unknown>).isAxiosError === true,
	},
}));

import ReputationBreakdownPanel from '../ReputationBreakdownPanel';
import type { KeyReputation } from '@/services/keyReputation.service';

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { success: false, message } },
		config: {},
		message,
	};
}

const REPUTATION: KeyReputation = {
	score: 842,
	tradeVolumeScore: 910,
	holderRetentionScore: 780,
	priceStabilityScore: 850,
	ratingScore: 828,
	updatedAt: '2026-12-22T00:00:00.000Z',
};

beforeEach(() => {
	mockGet.mockReset();
});

describe('ReputationBreakdownPanel with keyReputationService', () => {
	it('renders the composite score and metric breakdown', async () => {
		mockGet.mockResolvedValueOnce(ok(REPUTATION));

		render(<ReputationBreakdownPanel keyId="key-1" />);

		expect(
			await screen.findByRole('heading', { name: 'Reputation Score' })
		).toBeInTheDocument();
		expect(screen.getByTestId('reputation-breakdown-score')).toHaveTextContent(
			/842\s*\/\s*1000/
		);
		expect(screen.getByText('Trade Volume')).toBeInTheDocument();
		expect(screen.getAllByText('910 / 1000').length).toBeGreaterThan(0);
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/reputation');
	});

	it('shows a loading status while the score is loading', () => {
		mockGet.mockImplementationOnce(() => new Promise(() => {}));

		render(<ReputationBreakdownPanel keyId="key-1" />);

		expect(screen.getByRole('status')).toBeInTheDocument();
	});

	it('shows an accessible alert when the score request fails', async () => {
		mockGet.mockRejectedValueOnce(axiosError(503, 'Reputation service down'));

		render(<ReputationBreakdownPanel keyId="key-1" />);

		expect(await screen.findByRole('alert')).toHaveTextContent(
			"Couldn't load the reputation score. Please try again later."
		);
	});

	it('shows the error state when no score is available yet', async () => {
		mockGet.mockResolvedValueOnce(ok(null));

		render(<ReputationBreakdownPanel keyId="key-1" />);

		expect(await screen.findByRole('alert')).toBeInTheDocument();
	});
});
