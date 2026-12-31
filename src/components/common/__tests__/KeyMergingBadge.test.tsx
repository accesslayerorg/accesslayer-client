import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import KeyMergingBadge from '@/components/common/KeyMergingBadge';
import { keyMergeService } from '@/services/keyMerge.service';
import type { KeyMerge } from '@/types/keyMerge';

const merge: KeyMerge = {
	id: 'merge-1',
	keyAId: 'key-a',
	keyBId: 'key-b',
	mergedKeyId: 'key-merged',
	mergedKeyName: 'Merged Key',
	mergeRatioABps: 5000,
	status: 'migrating',
	migrationWindowEndsAt: new Date(Date.now() + 3_600_000).toISOString(),
	holdersTotalA: 10,
	holdersMigratedA: 2,
	holdersTotalB: 5,
	holdersMigratedB: 1,
};

function renderBadge(keyId: string) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={client}>
			<MemoryRouter>
				<KeyMergingBadge keyId={keyId} />
			</MemoryRouter>
		</QueryClientProvider>
	);
}

describe('KeyMergingBadge (#1648)', () => {
	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
	});

	it('shows a Merging badge linking to the merged key on both source profiles', async () => {
		const spy = vi
			.spyOn(keyMergeService, 'getMergeForKey')
			.mockImplementation(async keyId =>
				keyId === 'key-a' || keyId === 'key-b' ? merge : null
			);

		const first = renderBadge('key-a');
		expect(await screen.findByTestId('key-merging-badge')).toHaveTextContent(
			'Merging'
		);
		expect(screen.getByTestId('key-merging-badge')).toHaveAttribute(
			'href',
			'/creator/key-merged'
		);
		first.unmount();

		renderBadge('key-b');
		expect(await screen.findByTestId('key-merging-badge')).toHaveTextContent(
			'Merging'
		);
		expect(screen.getByTestId('key-merging-badge')).toHaveAttribute(
			'href',
			'/creator/key-merged'
		);
		expect(spy).toHaveBeenCalledWith('key-a');
		expect(spy).toHaveBeenCalledWith('key-b');
	});

	it('renders nothing for an unrelated or completed key', async () => {
		vi.spyOn(keyMergeService, 'getMergeForKey').mockResolvedValue(null);
		renderBadge('key-c');
		expect(screen.queryByTestId('key-merging-badge')).not.toBeInTheDocument();
		cleanup();

		const client = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		render(
			<QueryClientProvider client={client}>
				<MemoryRouter>
					<KeyMergingBadge
						keyId="key-a"
						merge={{ ...merge, status: 'completed' }}
					/>
				</MemoryRouter>
			</QueryClientProvider>
		);
		expect(screen.queryByTestId('key-merging-badge')).not.toBeInTheDocument();
	});
});
