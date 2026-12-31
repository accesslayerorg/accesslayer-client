import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Course } from '@/services/course.service';
import OverviewSection from '../OverviewSection';

vi.mock('@/hooks/usePerformanceBond', () => ({
	usePerformanceBond: () => ({
		data: undefined,
		isLoading: false,
		isError: false,
		refetch: vi.fn(),
	}),
}));
vi.mock('@/hooks/useCreatorContractActions', () => ({
	useTopUpPerformanceBondMutation: () => ({
		isPending: false,
		mutateAsync: vi.fn(),
	}),
}));
vi.mock('@/components/creator/PerformanceBondCard', () => ({
	default: () => <div data-testid="performance-bond-stub" />,
}));
vi.mock('@/components/creator/BondStatusPanel', () => ({
	default: () => null,
}));
vi.mock('@/components/common/GraduatedCurveMilestoneChart', () => ({
	GraduatedCurveMilestoneChart: () => null,
}));
vi.mock('@/components/common/KeyFeeHistoryChart', () => ({
	default: () => null,
}));
vi.mock('@/components/common/CreatorAnnouncementsPanel', () => ({
	default: () => null,
}));
vi.mock('@/components/events/CreatorEventsPanel', () => ({
	default: () => null,
}));
vi.mock('@/components/broadcasts/CreatorBroadcastsPanel', () => ({
	default: () => null,
}));

const creator = {
	id: 'key-1',
	title: 'Alex Rivers',
	description: '',
	price: 1,
	priceStroops: 10_000_000,
	creatorShareSupply: 250,
	instructorId: 'GCREATOR',
	category: 'Music',
	level: 'BEGINNER',
} as Course;

describe('OverviewSection (#1611)', () => {
	it('shows key stats and the shared sections', () => {
		render(
			<OverviewSection
				keyId="key-1"
				creator={creator}
				isKeyCreator={false}
			/>
		);
		const overview = screen.getByTestId('dashboard-overview-panel');
		expect(overview).toHaveTextContent('Music');
		expect(overview).toHaveTextContent('250');
		expect(
			screen.getByTestId('dashboard-announcements-section')
		).toBeInTheDocument();
		expect(
			screen.getByTestId('dashboard-events-section')
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('dashboard-broadcasts-section')
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('performance-bond-stub')
		).not.toBeInTheDocument();
	});

	it('adds creator-only sections for the key creator', () => {
		render(<OverviewSection keyId="key-1" creator={creator} isKeyCreator />);
		expect(
			screen.getByTestId('dashboard-broadcasts-section')
		).toBeInTheDocument();
		expect(screen.getByTestId('performance-bond-stub')).toBeInTheDocument();
	});
});
