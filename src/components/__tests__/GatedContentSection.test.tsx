import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import GatedContentSection from '../common/GatedContentSection';
import { useContentGateAccess } from '@/hooks/useContentGate';
import type { ContentGateConfig } from '@/types/contentGate';

vi.mock('@/hooks/useContentGate', () => ({
	useContentGateAccess: vi.fn(),
}));

const mockUseContentGateAccess = vi.mocked(useContentGateAccess);

function mockAccess(
	overrides: Partial<ReturnType<typeof useContentGateAccess>> = {}
) {
	mockUseContentGateAccess.mockReturnValue({
		data: undefined,
		isLoading: false,
		isError: false,
		...overrides,
	} as unknown as ReturnType<typeof useContentGateAccess>);
}

const THRESHOLD_GATE: ContentGateConfig = {
	gateType: 'threshold',
	thresholdAmount: 5,
};

beforeEach(() => {
	vi.clearAllMocks();
	mockAccess();
});

describe('GatedContentSection (#1207)', () => {
	it('renders nothing when the key has no configured gate', () => {
		const { container } = render(
			<GatedContentSection
				creatorId="creator-1"
				gateConfig={{ gateType: 'none', thresholdAmount: null }}
				walletAddress="wallet-1"
			/>
		);

		expect(container.firstChild).toBeNull();
		expect(
			screen.queryByTestId('gated-content-section')
		).not.toBeInTheDocument();
		expect(mockUseContentGateAccess).toHaveBeenCalledWith(
			'creator-1',
			'wallet-1',
			false
		);
	});

	it('asks the visitor to connect a wallet before checking access', () => {
		render(
			<GatedContentSection
				creatorId="creator-1"
				gateConfig={THRESHOLD_GATE}
				walletAddress={null}
			/>
		);

		expect(screen.getByTestId('gated-content-locked')).toBeInTheDocument();
		expect(screen.getByText(/Wallet Not Connected/i)).toBeInTheDocument();
		expect(mockUseContentGateAccess).toHaveBeenCalledWith(
			'creator-1',
			null,
			true
		);
	});

	it('shows a checking state while the access read is in flight', () => {
		mockAccess({ isLoading: true } as never);

		render(
			<GatedContentSection
				creatorId="creator-1"
				gateConfig={THRESHOLD_GATE}
				walletAddress="wallet-1"
			/>
		);

		expect(screen.getByTestId('gated-content-checking')).toBeInTheDocument();
		expect(
			screen.queryByTestId('gated-content-unlocked')
		).not.toBeInTheDocument();
	});

	it('shows the requirement and buy CTA for a denied threshold gate', () => {
		const onBuyClick = vi.fn();
		mockAccess({
			data: { allowed: false, reason: 'insufficient_holdings' },
		} as never);

		render(
			<GatedContentSection
				creatorId="creator-1"
				gateConfig={THRESHOLD_GATE}
				walletAddress="wallet-1"
				onBuyClick={onBuyClick}
			/>
		);

		expect(screen.getByTestId('gated-content-locked')).toBeInTheDocument();
		expect(screen.getByTestId('gated-content-requirement')).toHaveTextContent(
			'Threshold (5 tokens)'
		);

		fireEvent.click(screen.getByTestId('gated-content-cta'));
		expect(onBuyClick).toHaveBeenCalled();
	});

	it('shows the subscriber requirement and subscribe CTA for a denied subscriber gate', () => {
		const onSubscribeClick = vi.fn();
		const onBuyClick = vi.fn();
		mockAccess({ data: { allowed: false } } as never);

		render(
			<GatedContentSection
				creatorId="creator-1"
				gateConfig={{ gateType: 'subscriber', thresholdAmount: null }}
				walletAddress="wallet-1"
				onBuyClick={onBuyClick}
				onSubscribeClick={onSubscribeClick}
			/>
		);

		expect(screen.getByTestId('gated-content-requirement')).toHaveTextContent(
			'Subscriber Required'
		);

		fireEvent.click(screen.getByTestId('gated-content-cta'));
		expect(onSubscribeClick).toHaveBeenCalled();
		expect(onBuyClick).not.toHaveBeenCalled();
	});

	it('shows the gated content cards when the access check allows the wallet', () => {
		mockAccess({ data: { allowed: true, reason: null } } as never);

		render(
			<GatedContentSection
				creatorId="creator-1"
				gateConfig={{ gateType: 'holder', thresholdAmount: null }}
				walletAddress="wallet-1"
			/>
		);

		expect(screen.getByTestId('gated-content-unlocked')).toBeInTheDocument();
		expect(screen.getAllByTestId('gated-content-card')).toHaveLength(3);
		expect(
			screen.queryByTestId('gated-content-locked')
		).not.toBeInTheDocument();
	});

	it('falls back to token holdings when the access read is unavailable', () => {
		mockAccess({
			data: undefined,
			isLoading: false,
			isError: true,
		} as never);

		render(
			<GatedContentSection
				creatorId="creator-1"
				gateConfig={THRESHOLD_GATE}
				walletAddress="wallet-1"
				holdingsCount={5}
			/>
		);

		expect(screen.getByTestId('gated-content-unlocked')).toBeInTheDocument();
	});

	it('re-checks access when the connected wallet changes', () => {
		const { rerender } = render(
			<GatedContentSection
				creatorId="creator-1"
				gateConfig={THRESHOLD_GATE}
				walletAddress="wallet-1"
			/>
		);

		rerender(
			<GatedContentSection
				creatorId="creator-1"
				gateConfig={THRESHOLD_GATE}
				walletAddress="wallet-2"
			/>
		);

		expect(mockUseContentGateAccess).toHaveBeenLastCalledWith(
			'creator-1',
			'wallet-2',
			true
		);
	});
});
