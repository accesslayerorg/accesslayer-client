import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MediaKitCopyBlocks from '@/components/mediaKit/MediaKitCopyBlocks';
import { copyTextToClipboard } from '@/utils/clipboard.utils';
import type { CopyBlock } from '@/utils/mediaKitCopy';
import showToast from '@/utils/toast.util';

vi.mock('@/utils/clipboard.utils', () => ({
	copyTextToClipboard: vi.fn(),
}));

vi.mock('@/utils/toast.util', () => ({
	default: { success: vi.fn(), error: vi.fn() },
}));

const BLOCKS: CopyBlock[] = [
	{
		id: 'one-liner',
		label: 'One-liner',
		text: 'Ada Lovelace is on AccessLayer: 1.2K holders, key price 12.5 XLM.',
	},
	{
		id: 'stats',
		label: 'Stats',
		text: 'Key price: 12.5 XLM\nHolders: 1.2K',
	},
];

describe('MediaKitCopyBlocks (#1682)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	afterEach(cleanup);

	it('renders each copy block with an accessible copy button', () => {
		render(<MediaKitCopyBlocks blocks={BLOCKS} />);

		expect(
			screen.getByRole('heading', { name: 'Copy-ready text' })
		).toBeInTheDocument();
		expect(screen.getByText('One-liner')).toBeInTheDocument();
		expect(screen.getByTestId('copy-block-one-liner')).toHaveTextContent(
			BLOCKS[0].text
		);
		expect(screen.getByTestId('copy-block-stats')).toHaveTextContent(
			'Holders: 1.2K'
		);
		expect(
			screen.getByRole('button', { name: 'Copy One-liner' })
		).toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: 'Copy Stats' })
		).toBeInTheDocument();
	});

	it('copies the chosen block and confirms with a toast', async () => {
		vi.mocked(copyTextToClipboard).mockResolvedValue(undefined);
		const user = userEvent.setup();
		render(<MediaKitCopyBlocks blocks={BLOCKS} />);

		await user.click(screen.getByRole('button', { name: 'Copy Stats' }));

		expect(copyTextToClipboard).toHaveBeenCalledExactlyOnceWith(
			BLOCKS[1].text
		);
		await waitFor(() =>
			expect(showToast.success).toHaveBeenCalledWith('Stats copied')
		);
		expect(showToast.error).not.toHaveBeenCalled();
	});

	it('reports a clipboard failure without confirming success', async () => {
		vi.mocked(copyTextToClipboard).mockRejectedValue(
			new Error('Clipboard API is unavailable in this environment.')
		);
		const user = userEvent.setup();
		render(<MediaKitCopyBlocks blocks={BLOCKS} />);

		await user.click(screen.getByRole('button', { name: 'Copy One-liner' }));

		await waitFor(() =>
			expect(showToast.error).toHaveBeenCalledWith(
				'Could not copy the text.'
			)
		);
		expect(showToast.success).not.toHaveBeenCalled();
	});

	it('renders the section heading with no blocks', () => {
		render(<MediaKitCopyBlocks blocks={[]} />);

		expect(
			screen.getByRole('heading', { name: 'Copy-ready text' })
		).toBeInTheDocument();
		expect(screen.queryAllByRole('button')).toHaveLength(0);
	});
});
