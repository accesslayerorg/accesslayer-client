import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import MigrationWindowTracker from '@/components/common/MigrationWindowTracker';
import type { KeyMerge } from '@/types/keyMerge';

const NOW = Date.parse('2026-12-21T12:00:00.000Z');

function makeMerge(overrides: Partial<KeyMerge> = {}): KeyMerge {
	return {
		id: 'merge-1',
		keyAId: 'key-a',
		keyBId: 'key-b',
		mergedKeyId: 'key-merged',
		mergedKeyName: 'Merged Key',
		mergeRatioABps: 10_000,
		status: 'migrating',
		migrationWindowEndsAt: '2026-12-22T12:00:00.000Z',
		holdersTotalA: 10,
		holdersMigratedA: 5,
		holdersTotalB: 10,
		holdersMigratedB: 5,
		...overrides,
	};
}

function renderTracker(merge: KeyMerge) {
	return render(
		<MemoryRouter>
			<MigrationWindowTracker merge={merge} nowMs={NOW} />
		</MemoryRouter>
	);
}

describe('MigrationWindowTracker (#1648)', () => {
	it('shows time remaining and migrated holder percentage for both keys', () => {
		renderTracker(makeMerge());

		expect(screen.getByTestId('migration-window-tracker')).toBeInTheDocument();
		expect(screen.getByTestId('migration-countdown')).toHaveTextContent(
			'Time remaining: 1d 00h 00m 00s'
		);
		expect(screen.getByTestId('migration-migrated-percent')).toHaveTextContent(
			'50%'
		);
		expect(screen.getByTestId('migration-key-a-progress')).toHaveTextContent(
			'5 / 10 holders migrated'
		);
		expect(screen.getByTestId('migration-key-b-progress')).toHaveTextContent(
			'5 / 10 holders migrated'
		);
		expect(screen.getByRole('progressbar')).toHaveAttribute(
			'aria-valuenow',
			'50'
		);
		expect(screen.getByTestId('migration-merged-key-link')).toHaveAttribute(
			'href',
			'/creator/key-merged'
		);
	});

	it('shows completion when all holders have migrated', () => {
		renderTracker(
			makeMerge({
				holdersMigratedA: 10,
				holdersMigratedB: 10,
			})
		);

		expect(screen.getByTestId('migration-countdown')).toHaveTextContent(
			'Migration complete'
		);
		expect(screen.getByTestId('migration-migrated-percent')).toHaveTextContent(
			'100%'
		);
	});

	it('shows window ended when the deadline passed before migration completed', () => {
		renderTracker(
			makeMerge({
				migrationWindowEndsAt: '2026-12-20T12:00:00.000Z',
			})
		);

		expect(screen.getByTestId('migration-countdown')).toHaveTextContent(
			'Migration window ended'
		);
	});
});
