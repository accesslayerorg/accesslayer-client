import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { Course } from '@/services/course.service';
import DashboardCard from '../DashboardCard';
import DashboardHeader from '../DashboardHeader';
import RevenueSection from '../RevenueSection';
import MergeSection from '../MergeSection';
import SnapshotsSection from '../SnapshotsSection';
import { resolveDashboardTab } from '../dashboardConstants';

vi.mock('@/components/common/CreatorRevenuePanel', () => ({
	default: () => <div data-testid="creator-revenue-panel-stub" />,
}));
vi.mock('@/components/common/DistributeRevenuePanel', () => ({
	default: () => <div data-testid="distribute-revenue-panel-stub" />,
}));
vi.mock('@/components/creator/DeclareDividendPanel', () => ({
	default: () => <div data-testid="declare-dividend-panel-stub" />,
}));
vi.mock('@/components/creator/KeyMergePanel', () => ({
	default: () => <div data-testid="key-merge-panel-stub" />,
}));
vi.mock('@/components/creator/KeyHolderSnapshotHistoryPanel', () => ({
	default: ({ canTakeSnapshot }: { canTakeSnapshot: boolean }) => (
		<div
			data-testid="snapshot-panel-stub"
			data-can-take={String(canTakeSnapshot)}
		/>
	),
}));
vi.mock('@/components/common/DemoDataBanner', () => ({ default: () => null }));
vi.mock('@/hooks/useCreatorPrices', () => ({
	useCreatorPrices: () => ({ data: [] }),
}));

const creator = {
	id: 'key-1',
	title: 'Alex Rivers',
	description: 'Creator',
	price: 1,
	instructorId: 'GCREATOR',
	category: 'Art',
	level: 'BEGINNER',
} as Course;

const base = { keyId: 'key-1', creator, address: undefined };

describe('creator dashboard sections (#1611)', () => {
	it('resolves tabs from the URL, mapping whitelist to settings', () => {
		expect(resolveDashboardTab('governance')).toBe('governance');
		expect(resolveDashboardTab('whitelist')).toBe('settings');
		expect(resolveDashboardTab('nope')).toBe('overview');
		expect(resolveDashboardTab(null)).toBe('overview');
	});

	it('DashboardCard renders heading, description and labels the section', () => {
		render(
			<DashboardCard
				title="Title"
				description="Desc"
				testId="card"
				headingId="card-h"
			>
				<span>child</span>
			</DashboardCard>
		);
		const card = screen.getByTestId('card');
		expect(card).toHaveAttribute('aria-labelledby', 'card-h');
		expect(screen.getByRole('heading', { name: 'Title' })).toHaveAttribute(
			'id',
			'card-h'
		);
		expect(screen.getByText('Desc')).toHaveClass('mb-6');
		expect(screen.getByText('child')).toBeInTheDocument();
	});

	it('DashboardHeader shows the media kit link and deprecation banner when relevant', () => {
		const { rerender } = render(
			<MemoryRouter>
				<DashboardHeader
					keyId="key-1"
					creator={creator}
					isKeyCreator={false}
				/>
			</MemoryRouter>
		);
		expect(
			screen.getByText('Alex Rivers · Creator dashboard')
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('creator-dashboard-media-kit-link')
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('key-deprecated-banner')
		).not.toBeInTheDocument();

		rerender(
			<MemoryRouter>
				<DashboardHeader
					keyId="key-1"
					creator={{ ...creator, deprecated: true }}
					isKeyCreator
				/>
			</MemoryRouter>
		);
		expect(
			screen.getByTestId('creator-dashboard-media-kit-link')
		).toBeInTheDocument();
		expect(screen.getByTestId('key-deprecated-banner')).toBeInTheDocument();
	});

	it('RevenueSection only offers distribution to the key creator', () => {
		const { rerender } = render(
			<RevenueSection {...base} isKeyCreator={false} />
		);
		expect(screen.getByTestId('dashboard-revenue-panel')).toBeInTheDocument();
		expect(
			screen.queryByTestId('distribute-revenue-panel-stub')
		).not.toBeInTheDocument();
		rerender(<RevenueSection {...base} isKeyCreator />);
		expect(
			screen.getByTestId('distribute-revenue-panel-stub')
		).toBeInTheDocument();
	});

	it('RevenueSection only offers dividend declaration to the key creator (#1657)', () => {
		const { rerender } = render(
			<RevenueSection {...base} isKeyCreator={false} />
		);
		expect(
			screen.queryByTestId('declare-dividend-panel-stub')
		).not.toBeInTheDocument();
		rerender(<RevenueSection {...base} isKeyCreator />);
		expect(
			screen.getByTestId('declare-dividend-panel-stub')
		).toBeInTheDocument();
	});

	it('MergeSection explains that only the owner can merge', () => {
		const { rerender } = render(
			<MergeSection {...base} isKeyCreator={false} />
		);
		expect(screen.getByTestId('key-merge-creator-only')).toBeInTheDocument();
		rerender(<MergeSection {...base} isKeyCreator />);
		expect(screen.getByTestId('key-merge-panel-stub')).toBeInTheDocument();
	});

	it('SnapshotsSection lets only the creator take snapshots', () => {
		render(<SnapshotsSection keyId="key-1" isKeyCreator={false} />);
		expect(screen.getByTestId('snapshot-panel-stub')).toHaveAttribute(
			'data-can-take',
			'false'
		);
	});
});
