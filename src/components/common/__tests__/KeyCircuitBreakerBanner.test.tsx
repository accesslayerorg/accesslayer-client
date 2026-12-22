import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import KeyCircuitBreakerBanner from '../KeyCircuitBreakerBanner';
import { useStellarWallet } from '@/hooks/useStellarWallet';
import { hasKeyAdminRole } from '@/hooks/useKeyCircuitBreaker';
import type { KeyCircuitBreakerStatus } from '@/services/course.service';

vi.mock('@/hooks/useStellarWallet', () => ({ useStellarWallet: vi.fn() }));
vi.mock('@/utils/toast.util', () => ({
	default: { error: vi.fn(), success: vi.fn() },
}));

const ADMIN = 'GADMINWALLET1234567890';
const signMessage = vi.fn();

const status: KeyCircuitBreakerStatus = {
	status: 'triggered',
	triggeredAt: '2026-12-21T10:00:00.000Z',
	velocityPct: 27.5,
	thresholdPct: 15,
	resetMessage: 'reset-breaker:key-1:nonce-9',
};

function setup(isAdmin: boolean, onReset = vi.fn().mockResolvedValue(undefined)) {
	vi.mocked(useStellarWallet).mockReturnValue({
		address: ADMIN,
		isConnected: true,
		loading: false,
		activeSigner: { signMessage } as never,
	});
	render(
		<KeyCircuitBreakerBanner
			status={status}
			isAdmin={isAdmin}
			onReset={onReset}
		/>
	);
	return onReset;
}

describe('KeyCircuitBreakerBanner (#1645)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		signMessage.mockResolvedValue('sig-abc');
	});

	it('shows trigger time, velocity_pct and threshold_pct from the API', () => {
		setup(false);
		expect(screen.getByRole('alert')).toBeInTheDocument();
		expect(screen.getByTestId('circuit-breaker-velocity-pct')).toHaveTextContent(
			'27.5%'
		);
		expect(
			screen.getByTestId('circuit-breaker-threshold-pct')
		).toHaveTextContent('15%');
		expect(screen.getByTestId('circuit-breaker-triggered-at').textContent).not.toBe(
			'Unknown'
		);
	});

	it('hides the reset panel for non-admin wallets', () => {
		setup(false);
		expect(screen.queryByTestId('circuit-breaker-reset-panel')).toBeNull();
	});

	it('signs, confirms in a modal, then submits the reset', async () => {
		const user = userEvent.setup();
		const onReset = setup(true);

		expect(screen.getByTestId('circuit-breaker-submit-button')).toBeDisabled();
		await user.click(screen.getByTestId('circuit-breaker-sign-button'));
		expect(signMessage).toHaveBeenCalledWith('reset-breaker:key-1:nonce-9');

		await user.click(screen.getByTestId('circuit-breaker-submit-button'));
		expect(onReset).not.toHaveBeenCalled();
		await user.click(await screen.findByTestId('circuit-breaker-confirm-button'));

		await waitFor(() =>
			expect(onReset).toHaveBeenCalledWith({
				signature: 'sig-abc',
				signer: ADMIN,
				message: 'reset-breaker:key-1:nonce-9',
			})
		);
	});
});

describe('hasKeyAdminRole', () => {
	it('is false without an address or allowlisted role', () => {
		expect(hasKeyAdminRole(undefined, status)).toBe(false);
		expect(hasKeyAdminRole(ADMIN, status)).toBe(false);
	});

	it('is true when the wallet is listed as a key admin', () => {
		expect(
			hasKeyAdminRole(ADMIN.toLowerCase(), { ...status, adminWallets: [ADMIN] })
		).toBe(true);
	});
});
