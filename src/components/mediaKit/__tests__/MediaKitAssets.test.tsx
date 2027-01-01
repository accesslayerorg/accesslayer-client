import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MediaKitAssets from '@/components/mediaKit/MediaKitAssets';
import {
	MEDIA_KIT_ASSETS,
	assetFilename,
	downloadBlob,
	renderMediaKitAsset,
	type MediaKitAssetData,
} from '@/utils/mediaKitAssets';
import showToast from '@/utils/toast.util';
import { createDeferred } from '@/test';

vi.mock('@/utils/mediaKitAssets', async importOriginal => {
	const actual =
		await importOriginal<typeof import('@/utils/mediaKitAssets')>();
	return {
		...actual,
		renderMediaKitAsset: vi.fn(),
		downloadBlob: vi.fn(),
	};
});

vi.mock('@/utils/toast.util', () => ({
	default: { success: vi.fn(), error: vi.fn() },
}));

const DATA: MediaKitAssetData = {
	name: 'Ada Lovelace',
	handle: 'ada lovelace',
	avatarUrl: null,
	priceLabel: '12.5 XLM',
	holdersLabel: '1.2K holders',
	keyUrl: 'https://app.example.com/keys/key-1',
};

const PNG = new Blob(['png'], { type: 'image/png' });

describe('MediaKitAssets (#1682)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	afterEach(cleanup);

	it('renders a download button for every generated asset', () => {
		render(<MediaKitAssets data={DATA} />);

		expect(
			screen.getByRole('heading', { name: 'Downloads' })
		).toBeInTheDocument();
		expect(screen.getAllByRole('button')).toHaveLength(
			MEDIA_KIT_ASSETS.length
		);
		for (const spec of MEDIA_KIT_ASSETS) {
			expect(screen.getByRole('button', { name: spec.label })).toBeEnabled();
		}
	});

	it('renders the asset and downloads it with a sanitized filename', async () => {
		vi.mocked(renderMediaKitAsset).mockResolvedValue(PNG);
		const user = userEvent.setup();
		render(<MediaKitAssets data={DATA} />);

		await user.click(
			screen.getByRole('button', { name: 'Banner · 1500 × 500' })
		);

		const banner = MEDIA_KIT_ASSETS.find(asset => asset.id === 'banner')!;
		expect(renderMediaKitAsset).toHaveBeenCalledExactlyOnceWith(banner, DATA);
		expect(downloadBlob).toHaveBeenCalledExactlyOnceWith(
			PNG,
			assetFilename(DATA.handle, banner)
		);
		expect(downloadBlob).toHaveBeenCalledWith(PNG, 'ada_lovelace-banner.png');
	});

	it('disables every button while an asset is being rendered', async () => {
		const deferred = createDeferred<Blob>();
		vi.mocked(renderMediaKitAsset).mockReturnValue(deferred.promise);
		const user = userEvent.setup();
		render(<MediaKitAssets data={DATA} />);

		await user.click(
			screen.getByRole('button', { name: 'Avatar · 128 × 128' })
		);

		for (const button of screen.getAllByRole('button')) {
			expect(button).toBeDisabled();
		}
		expect(downloadBlob).not.toHaveBeenCalled();

		await act(async () => {
			deferred.resolve(PNG);
			await deferred.promise;
		});

		await waitFor(() => {
			for (const button of screen.getAllByRole('button')) {
				expect(button).toBeEnabled();
			}
		});
		expect(downloadBlob).toHaveBeenCalledWith(
			PNG,
			'ada_lovelace-avatar-128.png'
		);
	});

	it('reports the render error and re-enables the buttons', async () => {
		vi.mocked(renderMediaKitAsset).mockRejectedValue(
			new Error('Canvas is not available in this browser.')
		);
		const user = userEvent.setup();
		render(<MediaKitAssets data={DATA} />);

		await user.click(
			screen.getByRole('button', { name: 'Square card · 1080 × 1080' })
		);

		await waitFor(() =>
			expect(showToast.error).toHaveBeenCalledWith(
				'Canvas is not available in this browser.'
			)
		);
		expect(downloadBlob).not.toHaveBeenCalled();
		expect(
			screen.getByRole('button', {
				name: 'Square card · 1080 × 1080',
			})
		).toBeEnabled();
	});

	it('falls back to a generic message for non-Error failures', async () => {
		vi.mocked(renderMediaKitAsset).mockRejectedValue('boom');
		const user = userEvent.setup();
		render(<MediaKitAssets data={DATA} />);

		await user.click(
			screen.getByRole('button', { name: 'Avatar · 256 × 256' })
		);

		await waitFor(() =>
			expect(showToast.error).toHaveBeenCalledWith(
				'Could not create the image.'
			)
		);
		expect(downloadBlob).not.toHaveBeenCalled();
	});
});
