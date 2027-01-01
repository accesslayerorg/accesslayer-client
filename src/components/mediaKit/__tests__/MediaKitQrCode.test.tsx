import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MediaKitQrCode from '@/components/mediaKit/MediaKitQrCode';
import { downloadQrPng } from '@/utils/qrDownload.utils';

vi.mock('@/utils/qrDownload.utils', () => ({
	downloadQrPng: vi.fn(),
}));

const KEY_URL = 'https://app.example.com/keys/key-1';

describe('MediaKitQrCode (#1682)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	afterEach(cleanup);

	it('renders the key link and an accessible QR canvas', () => {
		render(<MediaKitQrCode url={KEY_URL} handle="ada" />);

		expect(
			screen.getByRole('heading', { name: 'QR code' })
		).toBeInTheDocument();
		const link = screen.getByTestId('media-kit-qr-url');
		expect(link).toHaveAttribute('href', KEY_URL);
		expect(link).toHaveTextContent(KEY_URL);

		const qr = screen.getByRole('img', {
			name: `QR code for ${KEY_URL}`,
		});
		expect(qr).toBe(screen.getByTestId('media-kit-qr'));
		expect(qr.tagName).toBe('CANVAS');
	});

	it('downloads the QR canvas with a handle-derived filename', async () => {
		const user = userEvent.setup();
		render(<MediaKitQrCode url={KEY_URL} handle="ada" />);

		await user.click(screen.getByRole('button', { name: 'Download QR' }));

		expect(downloadQrPng).toHaveBeenCalledTimes(1);
		const [canvasRef, filename] = vi.mocked(downloadQrPng).mock.calls[0]!;
		expect(canvasRef.current).toBe(screen.getByTestId('media-kit-qr'));
		expect(filename).toBe('ada-qr');
	});

	it('passes the handle through to the download filename', async () => {
		const user = userEvent.setup();
		render(<MediaKitQrCode url={KEY_URL} handle="grace-hopper" />);

		await user.click(screen.getByRole('button', { name: 'Download QR' }));

		const [, filename] = vi.mocked(downloadQrPng).mock.calls[0]!;
		expect(filename).toBe('grace-hopper-qr');
	});
});
