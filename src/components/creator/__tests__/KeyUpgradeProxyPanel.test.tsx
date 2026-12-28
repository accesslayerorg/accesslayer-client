import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import KeyUpgradeProxyPanel, {
	type KeyUpgradeProxyPanelProps,
} from '../KeyUpgradeProxyPanel';
import type { KeyUpgradeProxyState } from '@/types/keyUpgradeProxy';

const CURRENT = 'CAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQC526';
const NEXT = 'CABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAFNSZ';
const OLDER = 'CABQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGCK3';
const NOW = Date.parse('2026-12-21T12:00:00Z');

function state(overrides: Partial<KeyUpgradeProxyState> = {}): KeyUpgradeProxyState {
	return {
		isProxy: true,
		currentImplementation: CURRENT,
		pendingUpgrade: null,
		history: [],
		...overrides,
	};
}

function renderPanel(props: Partial<KeyUpgradeProxyPanelProps> = {}) {
	const handlers = {
		onPropose: vi.fn(),
		onCancel: vi.fn(),
		onExecute: vi.fn(),
	};
	const utils = render(
		<KeyUpgradeProxyPanel state={state()} {...handlers} {...props} />
	);
	return { ...utils, ...handlers };
}

describe('KeyUpgradeProxyPanel', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it('shows the current implementation truncated with a copy button', async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.assign(navigator, { clipboard: { writeText } });
		renderPanel();

		const current = screen.getByTestId('key-upgrade-proxy-current');
		expect(current).toHaveTextContent('CAAQ...C526');
		expect(current).toHaveAttribute('title', CURRENT);

		await act(async () => {
			fireEvent.click(screen.getByTestId('key-upgrade-proxy-current-copy'));
		});
		expect(writeText).toHaveBeenCalledWith(CURRENT);
		expect(screen.getByLabelText('Address copied')).toBeInTheDocument();
	});

	it('shows the pending card with a live countdown and a locked Execute button', () => {
		const { onExecute } = renderPanel({
			state: state({
				pendingUpgrade: {
					proposedImplementation: NEXT,
					timelockExpiry: '2026-12-21T12:00:05Z',
				},
			}),
		});

		const card = screen.getByTestId('key-upgrade-proxy-pending');
		expect(within(card).getByTestId('key-upgrade-proxy-proposed')).toHaveTextContent('CABA...FNSZ');
		expect(screen.getByTestId('key-upgrade-proxy-countdown')).toHaveTextContent('00:00:05');
		const execute = screen.getByTestId('key-upgrade-proxy-execute');
		expect(execute).toBeDisabled();
		fireEvent.click(execute);
		expect(onExecute).not.toHaveBeenCalled();
		expect(screen.queryByTestId('key-upgrade-proxy-propose-form')).not.toBeInTheDocument();

		act(() => {
			vi.advanceTimersByTime(4_000);
		});
		expect(screen.getByTestId('key-upgrade-proxy-countdown')).toHaveTextContent('00:00:01');
		expect(screen.getByTestId('key-upgrade-proxy-execute')).toBeDisabled();

		act(() => {
			vi.advanceTimersByTime(1_000);
		});
		expect(screen.getByTestId('key-upgrade-proxy-countdown')).toHaveTextContent('Ready to execute');
		expect(screen.getByTestId('key-upgrade-proxy-execute')).toBeEnabled();
		fireEvent.click(screen.getByTestId('key-upgrade-proxy-execute'));
		expect(onExecute).toHaveBeenCalledTimes(1);
	});

	it('cancels the pending upgrade, and the card clears once the state has none', () => {
		const pendingState = state({
			pendingUpgrade: { proposedImplementation: NEXT, timelockExpiry: '2026-12-22T12:00:00Z' },
		});
		const { onCancel, rerender, onPropose, onExecute } = renderPanel({ state: pendingState });

		fireEvent.click(screen.getByTestId('key-upgrade-proxy-cancel'));
		expect(onCancel).toHaveBeenCalledTimes(1);

		rerender(
			<KeyUpgradeProxyPanel
				state={state()}
				onPropose={onPropose}
				onCancel={onCancel}
				onExecute={onExecute}
			/>
		);
		expect(screen.queryByTestId('key-upgrade-proxy-pending')).not.toBeInTheDocument();
		expect(screen.getByTestId('key-upgrade-proxy-propose-form')).toBeInTheDocument();
	});

	it('validates and submits a proposed implementation', () => {
		const { onPropose } = renderPanel();
		const input = screen.getByTestId('key-upgrade-proxy-input');
		const submit = screen.getByTestId('key-upgrade-proxy-propose');

		fireEvent.click(submit);
		expect(screen.getByRole('alert')).toHaveTextContent('Enter the new implementation');

		fireEvent.change(input, { target: { value: CURRENT } });
		fireEvent.click(submit);
		expect(screen.getByRole('alert')).toHaveTextContent('already the current implementation');

		fireEvent.change(input, { target: { value: 'not-an-address' } });
		fireEvent.click(submit);
		expect(screen.getByRole('alert')).toHaveTextContent('valid Soroban contract address');
		expect(onPropose).not.toHaveBeenCalled();

		fireEvent.change(input, { target: { value: ` ${NEXT} ` } });
		fireEvent.click(submit);
		expect(onPropose).toHaveBeenCalledWith(NEXT);
	});

	it('lists upgrade history newest first', () => {
		renderPanel({
			state: state({
				history: [
					{ id: 'old', fromImplementation: OLDER, toImplementation: NEXT, executedAt: '2026-03-01T10:00:00Z' },
					{ id: 'new', fromImplementation: NEXT, toImplementation: CURRENT, executedAt: '2026-11-01T10:00:00Z' },
				],
			}),
		});
		const items = within(screen.getByTestId('key-upgrade-proxy-history')).getAllByRole('listitem');
		expect(items.map(item => item.getAttribute('data-testid'))).toEqual([
			'key-upgrade-proxy-history-new',
			'key-upgrade-proxy-history-old',
		]);
		expect(within(items[0]).getByText('CAAQ...C526')).toBeInTheDocument();
	});

	it('renders loading, error, empty-history and non-proxy states', () => {
		const { rerender, onPropose, onCancel, onExecute } = renderPanel({ isLoading: true, state: undefined });
		expect(screen.getByLabelText('Loading upgrade proxy')).toBeInTheDocument();

		const handlers = { onPropose, onCancel, onExecute };
		rerender(<KeyUpgradeProxyPanel state={undefined} isError {...handlers} />);
		expect(screen.getByRole('alert')).toHaveTextContent('could not be loaded');

		rerender(<KeyUpgradeProxyPanel state={state()} {...handlers} />);
		expect(screen.getByTestId('key-upgrade-proxy-history-empty')).toBeInTheDocument();

		rerender(<KeyUpgradeProxyPanel state={state({ isProxy: false })} {...handlers} />);
		expect(screen.getByTestId('key-upgrade-proxy-not-proxy')).toBeInTheDocument();
	});
});
