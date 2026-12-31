/**
 * The upgrade proxy panel against missing and present backend endpoints (#1557).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import UpgradeProxyPanel from '@/components/admin/UpgradeProxyPanel';
import { adminService } from '@/services/admin.service';
import { ApiError } from '@/services/api.service';

vi.mock('@/services/admin.service', () => ({
	adminService: {
		getUpgradeProxyStatus: vi.fn(),
		getPendingUpgrade: vi.fn(),
		getUpgradeHistory: vi.fn(),
		executeUpgrade: vi.fn(),
		toggleEmergencyFreeze: vi.fn(),
	},
}));
vi.mock('@/hooks/useStellarWallet', () => ({
	useStellarWallet: () => ({
		address: 'GADMIN1234567890',
		isConnected: true,
		activeSigner: { signMessage: vi.fn() },
	}),
}));

const service = vi.mocked(adminService);

function renderPanel() {
	const client = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0 } },
	});
	render(
		<QueryClientProvider client={client}>
			<UpgradeProxyPanel isAdmin />
		</QueryClientProvider>
	);
	return client;
}

describe('UpgradeProxyPanel availability (#1557)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		service.getPendingUpgrade.mockResolvedValue(null);
		service.getUpgradeHistory.mockResolvedValue([]);
	});

	it.each([404, 501])(
		'shows unavailable with no actions or empty data on %s',
		async status => {
			service.getUpgradeProxyStatus.mockRejectedValue(
				new ApiError('missing', status)
			);

			renderPanel();

			expect(
				await screen.findByTestId('upgrade-proxy-unavailable')
			).toHaveTextContent('unavailable');
			expect(screen.queryByRole('button')).not.toBeInTheDocument();
			expect(
				screen.queryByText(/No pending upgrade|No upgrade history/)
			).not.toBeInTheDocument();
			expect(
				screen.getByRole('link', { name: 'Backend tracking issue' })
			).toHaveAttribute(
				'href',
				expect.stringContaining('accesslayer-server')
			);
			expect(service.getPendingUpgrade).not.toHaveBeenCalled();
			expect(service.getUpgradeHistory).not.toHaveBeenCalled();
		}
	);

	it('switches on once the endpoints respond', async () => {
		service.getUpgradeProxyStatus.mockRejectedValueOnce(
			new ApiError('missing', 404)
		);
		service.getUpgradeProxyStatus.mockResolvedValue({
			logicAddress: null,
			isFrozen: false,
		});

		const client = renderPanel();
		await screen.findByTestId('upgrade-proxy-unavailable');
		await client.refetchQueries();

		expect(
			await screen.findByTestId('upgrade-proxy-freeze-toggle')
		).toBeEnabled();
		expect(
			screen.queryByTestId('upgrade-proxy-unavailable')
		).not.toBeInTheDocument();
		await waitFor(() =>
			expect(
				screen.getByText(/No pending upgrade proposals/)
			).toBeInTheDocument()
		);
	});

	it('keeps a server error distinct from unavailable', async () => {
		service.getUpgradeProxyStatus.mockRejectedValue(
			new ApiError('down', 500)
		);

		renderPanel();

		expect(await screen.findByRole('alert')).toHaveTextContent(
			'could not be loaded'
		);
		expect(
			screen.queryByTestId('upgrade-proxy-unavailable')
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('upgrade-proxy-freeze-toggle')
		).not.toBeInTheDocument();
	});
});
