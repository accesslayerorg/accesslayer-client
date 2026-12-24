import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import TimezoneSetting from '@/components/settings/TimezoneSetting';
import { useTimezone } from '@/hooks/useTimezone';
import { renderWithProviders } from '@/test';

describe('TimezoneSetting (#1680)', () => {
	beforeEach(() => {
		useTimezone.getState().setAutoDetect();
	});

	it('renders the timezone heading and live preview', () => {
		renderWithProviders(<TimezoneSetting />);

		expect(
			screen.getByRole('heading', { name: /timezone & date display/i })
		).toBeInTheDocument();
		expect(screen.getByTestId('timezone-preview-pill')).toBeInTheDocument();
		expect(screen.getByTestId('timezone-autodetect-button')).toBeInTheDocument();
		expect(screen.getByTestId('timezone-utc-button')).toBeInTheDocument();
	});

	it('selects UTC from the quick action', async () => {
		const user = userEvent.setup();
		renderWithProviders(<TimezoneSetting />);

		await user.click(screen.getByTestId('timezone-utc-button'));

		expect(useTimezone.getState().timezone).toBe('UTC');
		expect(useTimezone.getState().isAuto).toBe(false);
		expect(screen.getByTestId('timezone-option-UTC')).toHaveTextContent('UTC');
	});

	it('filters the timezone list from the search field', async () => {
		const user = userEvent.setup();
		renderWithProviders(<TimezoneSetting />);

		await user.type(screen.getByTestId('timezone-search-input'), 'Tokyo');

		expect(screen.getByTestId('timezone-option-Asia/Tokyo')).toBeInTheDocument();
		expect(
			screen.queryByTestId('timezone-option-America/New_York')
		).not.toBeInTheDocument();
	});

	it('selects a searched timezone', async () => {
		const user = userEvent.setup();
		renderWithProviders(<TimezoneSetting />);

		await user.type(screen.getByTestId('timezone-search-input'), 'Tokyo');
		await user.click(screen.getByTestId('timezone-option-Asia/Tokyo'));

		expect(useTimezone.getState().timezone).toBe('Asia/Tokyo');
		expect(useTimezone.getState().isAuto).toBe(false);
	});

	it('returns to auto-detect', async () => {
		const user = userEvent.setup();
		useTimezone.getState().setTimezone('UTC');

		renderWithProviders(<TimezoneSetting />);
		await user.click(screen.getByTestId('timezone-autodetect-button'));

		expect(useTimezone.getState().isAuto).toBe(true);
	});

	it('shows an empty filtered list when nothing matches', async () => {
		const user = userEvent.setup();
		renderWithProviders(<TimezoneSetting />);

		await user.type(
			screen.getByTestId('timezone-search-input'),
			'not-a-real-zone'
		);

		expect(screen.getByTestId('timezone-options-list')).toBeEmptyDOMElement();
	});
});
