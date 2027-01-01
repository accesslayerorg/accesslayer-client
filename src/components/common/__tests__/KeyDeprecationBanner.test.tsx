import { act, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { ComponentProps } from 'react';
import KeyDeprecationBanner from '@/components/common/KeyDeprecationBanner';
import { courseService } from '@/services/course.service';
import { buildCreator, buildKeyBuybackInfo, renderWithProviders } from '@/test';

vi.mock('@/services/course.service', async importOriginal => {
	const original =
		await importOriginal<typeof import('@/services/course.service')>();
	return {
		...original,
		courseService: {
			...original.courseService,
			getKeyBuyback: vi.fn(),
		},
	};
});

const mockGetKeyBuyback = vi.mocked(courseService.getKeyBuyback);

const baseCreator = buildCreator({
	id: 'creator-dep-1',
	title: 'Luna Starlight',
	description: 'Top crypto artist',
	price: 0.25,
	priceStroops: 2_500_000,
	category: 'Art',
	level: 'BEGINNER',
	instructorId: 'luna',
	deprecated: false,
});

describe('KeyDeprecationBanner (#923)', () => {
	beforeEach(() => {
		mockGetKeyBuyback.mockReset();
		mockGetKeyBuyback.mockResolvedValue(
			buildKeyBuybackInfo({
				keyId: 'creator-dep-1',
				terms: 'Guaranteed settlement at 0.25 XLM',
			})
		);
	});

	const renderBanner = (
		props: Partial<ComponentProps<typeof KeyDeprecationBanner>> = {}
	) => {
		const mergedProps = {
			creator: { ...baseCreator, deprecated: true, ...props.creator },
			userAddress: 'GWALLET123',
			holdingsCount: 5,
			onInitiateBuyback: vi.fn(),
			...props,
		};

		return {
			...renderWithProviders(<KeyDeprecationBanner {...mergedProps} />),
			props: mergedProps,
		};
	};

	it('returns null and does not render when key is not deprecated', () => {
		renderWithProviders(
			<KeyDeprecationBanner
				creator={{ ...baseCreator, deprecated: false }}
			/>
		);

		expect(
			screen.queryByTestId('key-deprecation-banner')
		).not.toBeInTheDocument();
	});

	it('renders banner when key is deprecated', () => {
		renderBanner();
		expect(screen.getByTestId('key-deprecation-banner')).toBeInTheDocument();
		expect(screen.getByText('Key Deprecated')).toBeInTheDocument();
	});

	it('displays contract buyback price and expiry date once loaded', async () => {
		mockGetKeyBuyback.mockResolvedValue(
			buildKeyBuybackInfo({
				keyId: 'creator-dep-1',
				buybackPriceStroops: 3_000_000,
				expiryDate: new Date(Date.now() + 3_600_000).toISOString(),
				terms: 'Simulated floor-price exit at 0.3 XLM',
			})
		);

		renderBanner();

		expect(await screen.findByText('0.3 XLM')).toBeInTheDocument();
		expect(screen.getByTestId('buyback-price')).toHaveTextContent('0.3 XLM');
		expect(screen.getByTestId('buyback-expiry')).toBeInTheDocument();
	});

	it('renders custom deprecationReason when provided', () => {
		renderBanner({
			creator: {
				...baseCreator,
				deprecated: true,
				deprecationReason: 'Creator migrated to new multi-token contract.',
			},
		});

		expect(
			screen.getByText('Creator migrated to new multi-token contract.')
		).toBeInTheDocument();
	});

	it('enables Exit Now button when user holds keys and calls onInitiateBuyback on click', () => {
		const onInitiate = vi.fn();
		renderBanner({
			holdingsCount: 8,
			onInitiateBuyback: onInitiate,
		});

		const btn = screen.getByTestId('initiate-buyback-button');
		expect(btn).toBeEnabled();
		expect(btn).toHaveTextContent('Exit Now');
		expect(screen.getByText(/Holding 8 keys/i)).toBeInTheDocument();

		fireEvent.click(btn);
		expect(onInitiate).toHaveBeenCalledTimes(1);
	});

	it('disables Exit Now button when user holds 0 keys', () => {
		renderBanner({
			holdingsCount: 0,
		});

		const btn = screen.getByTestId('initiate-buyback-button');
		expect(btn).toBeDisabled();
		expect(btn).toHaveTextContent('No Keys Held');
	});

	it('shows countdown then hides banner after the window expires', async () => {
		vi.useFakeTimers({
			toFake: ['Date', 'setInterval', 'clearInterval'],
		});
		const expiresAt = new Date(Date.now() + 65_000).toISOString();
		mockGetKeyBuyback.mockResolvedValue(
			buildKeyBuybackInfo({
				keyId: 'creator-dep-1',
				expiryDate: expiresAt,
			})
		);

		renderBanner({ holdingsCount: 3 });

		await waitFor(() => {
			expect(screen.getByTestId('buyback-expiry')).toHaveTextContent(
				/Closes in/
			);
		});

		act(() => {
			vi.advanceTimersByTime(70_000);
		});
		expect(
			screen.queryByTestId('key-deprecation-banner')
		).not.toBeInTheDocument();
		vi.useRealTimers();
	});

	it('displays settlement receipt banner when recentSettlement is provided', () => {
		renderBanner({
			holdingsCount: 0,
			recentSettlement: {
				txHash: '0xabc123',
				creatorId: 'creator-dep-1',
				quantity: 5,
				buybackPriceStroops: 2_500_000,
				totalPayoutStroops: 12_500_000,
				settledAt: new Date().toISOString(),
				simulated: true,
			},
		});

		expect(
			screen.getByText(
				/Simulated exit recorded! Exited 5 keys for 1.25 XLM in demo mode/i
			)
		).toBeInTheDocument();
	});
});
