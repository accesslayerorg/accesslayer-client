import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import MediaKitStatsCard from '@/components/mediaKit/MediaKitStatsCard';
import type { MediaKitStats } from '@/hooks/useMediaKit';

const STATS: MediaKitStats = {
	keyName: 'Ada Lovelace',
	avatarUrl: null,
	priceLabel: '12.5 XLM',
	holdersLabel: '1.2K',
	volume24hLabel: '50 XLM',
	ageDays: 10,
	ageLabel: '10 days',
};

describe('MediaKitStatsCard (#1682)', () => {
	afterEach(cleanup);

	it('renders every key stat with its label', () => {
		render(<MediaKitStatsCard stats={STATS} updatedAt={null} />);

		const section = screen
			.getByRole('heading', { name: 'Stats' })
			.closest('section')!;
		expect(within(section).getByText('Key price')).toBeInTheDocument();
		expect(within(section).getByText('12.5 XLM')).toBeInTheDocument();
		expect(within(section).getByText('Holders')).toBeInTheDocument();
		expect(within(section).getByText('1.2K')).toBeInTheDocument();
		expect(within(section).getByText('24h volume')).toBeInTheDocument();
		expect(within(section).getByText('50 XLM')).toBeInTheDocument();
		expect(within(section).getByText('Key age')).toBeInTheDocument();
		expect(within(section).getByText('10 days')).toBeInTheDocument();
	});

	it('says the stats have not been refreshed yet when there is no timestamp', () => {
		render(<MediaKitStatsCard stats={STATS} updatedAt={null} />);

		const updated = screen.getByTestId('media-kit-stats-updated');
		expect(updated).toHaveTextContent('Not refreshed yet');
		expect(updated.querySelector('time')).not.toBeInTheDocument();
	});

	it('shows the last-updated time with an ISO dateTime when refreshed', () => {
		const updatedAt = new Date('2026-10-20T12:00:00Z');
		const { container } = render(
			<MediaKitStatsCard stats={STATS} updatedAt={updatedAt} />
		);

		expect(screen.getByTestId('media-kit-stats-updated')).toHaveTextContent(
			/Last updated/
		);
		const time = container.querySelector('time');
		expect(time).not.toBeNull();
		expect(time).toHaveAttribute('dateTime', updatedAt.toISOString());
		expect(time).toHaveTextContent(updatedAt.toLocaleString());
	});
});
