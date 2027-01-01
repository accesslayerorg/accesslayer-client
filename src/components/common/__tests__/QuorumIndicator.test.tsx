import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import QuorumIndicator from '../QuorumIndicator';

describe('QuorumIndicator', () => {
	it('renders Quorum reached status when participation meets or exceeds threshold', () => {
		render(
			<QuorumIndicator
				quorumBps={4000}
				totalVotingWeight={450}
				totalCirculatingSupply={1000}
			/>
		);

		const status = screen.getByRole('status', {
			name: 'Quorum reached: 45.0% participation',
		});
		expect(status).toBeInTheDocument();
		expect(screen.getByText('Quorum reached')).toBeInTheDocument();
		expect(screen.getByText('45.0% / 40%')).toBeInTheDocument();
	});

	it('renders Quorum not yet reached status when below threshold and updates on rerender', () => {
		const { rerender } = render(
			<QuorumIndicator
				quorumBps={5000}
				totalVotingWeight={250}
				totalCirculatingSupply={1000}
			/>
		);

		expect(
			screen.getByRole('status', {
				name: 'Quorum not yet reached: 25.0% participation, 50% required',
			})
		).toBeInTheDocument();
		expect(screen.getByText('Quorum not yet reached')).toBeInTheDocument();

		rerender(
			<QuorumIndicator
				quorumBps={5000}
				totalVotingWeight={600}
				totalCirculatingSupply={1000}
			/>
		);

		expect(
			screen.getByRole('status', {
				name: 'Quorum reached: 60.0% participation',
			})
		).toBeInTheDocument();
	});

	it('handles zero or negative circulating supply safely as empty participation', () => {
		render(
			<QuorumIndicator
				quorumBps={3000}
				totalVotingWeight={100}
				totalCirculatingSupply={0}
			/>
		);

		expect(screen.getByText('0.0% / 0%')).toBeInTheDocument();
		expect(screen.getByText('Quorum not yet reached')).toBeInTheDocument();
	});
});
