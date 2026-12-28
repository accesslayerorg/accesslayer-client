import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import PriceAlertRow from '../PriceAlertRow';
import { priceAlertStorage } from '@/lib/priceAlertStorage';
import type { PriceAlert } from '@/types/priceAlert.types';

const alert: PriceAlert = {
	id: 'alert-1',
	creatorId: 'key-1',
	creatorTitle: 'Ada Keys',
	thresholdStroops: 25_000_000,
	direction: 'above',
	active: true,
	createdAt: '2026-12-20T00:00:00.000Z',
	lastTriggeredAt: null,
};

function renderRow(overrides: Partial<PriceAlert> = {}) {
	const props = {
		alert: { ...alert, ...overrides },
		onDelete: vi.fn(),
		onToggle: vi.fn(),
		onSaveThreshold: vi.fn(),
	};
	render(
		<ul>
			<PriceAlertRow {...props} />
		</ul>
	);
	return props;
}

describe('PriceAlertRow (#1656)', () => {
	it('shows key name, direction, threshold and active status', () => {
		renderRow();
		expect(screen.getByText('Ada Keys')).toBeInTheDocument();
		expect(screen.getByText(/Above 2\.5000 XLM/)).toBeInTheDocument();
		expect(screen.getByText('Active')).toBeInTheDocument();
	});

	it('toggles active state without deleting', async () => {
		const user = userEvent.setup();
		const props = renderRow();
		await user.click(
			screen.getByRole('switch', { name: /pause alert for ada keys/i })
		);
		expect(props.onToggle).toHaveBeenCalledWith('alert-1');
		expect(props.onDelete).not.toHaveBeenCalled();
	});

	it('shows paused status and resume switch', () => {
		renderRow({ active: false });
		expect(screen.getByText('Paused')).toBeInTheDocument();
		expect(
			screen.getByRole('switch', { name: /resume alert for ada keys/i })
		).toHaveAttribute('aria-checked', 'false');
	});

	it('edits threshold inline and confirms the save', async () => {
		const user = userEvent.setup();
		const props = renderRow();
		await user.click(
			screen.getByRole('button', { name: /edit threshold for ada keys/i })
		);
		const input = screen.getByLabelText(/threshold in xlm/i);
		await user.clear(input);
		await user.type(input, '3.25');
		await user.click(
			screen.getByRole('button', { name: /save threshold for ada keys/i })
		);
		expect(props.onSaveThreshold).toHaveBeenCalledWith('alert-1', 32_500_000);
		expect(screen.getByText('Saved')).toBeInTheDocument();
	});

	it('rejects a non-positive threshold', async () => {
		const user = userEvent.setup();
		const props = renderRow();
		await user.click(
			screen.getByRole('button', { name: /edit threshold for ada keys/i })
		);
		const input = screen.getByLabelText(/threshold in xlm/i);
		await user.clear(input);
		await user.type(input, '0');
		await user.click(
			screen.getByRole('button', { name: /save threshold for ada keys/i })
		);
		expect(props.onSaveThreshold).not.toHaveBeenCalled();
		expect(screen.getByRole('alert')).toHaveTextContent(/above 0/i);
	});

	it('asks for confirmation before deleting', async () => {
		const user = userEvent.setup();
		const props = renderRow();
		await user.click(
			screen.getByRole('button', { name: /delete alert for ada keys/i })
		);
		expect(props.onDelete).not.toHaveBeenCalled();
		expect(
			screen.getByRole('dialog', { name: /delete this price alert/i })
		).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: /^delete alert$/i }));
		expect(props.onDelete).toHaveBeenCalledWith('alert-1');
	});

	it('treats legacy stored alerts without active as active', () => {
		localStorage.setItem(
			'accesslayer:price-alerts',
			JSON.stringify([{ ...alert, active: undefined }])
		);
		expect(priceAlertStorage.getAll()[0].active).toBe(true);
		localStorage.clear();
	});
});
