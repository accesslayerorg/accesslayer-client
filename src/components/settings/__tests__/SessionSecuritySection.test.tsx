import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import SessionSecuritySection from '@/components/settings/SessionSecuritySection';
import { renderWithProviders } from '@/test';
import type { Session } from '@/services/session.service';

function makeSession(overrides: Partial<Session> = {}): Session {
	return {
		id: 'sess-1',
		device: 'MacBook Pro',
		browser: 'Chrome 121',
		ipAddress: '203.0.113.10',
		lastActiveAt: '2026-12-20T12:00:00.000Z',
		createdAt: '2026-12-01T12:00:00.000Z',
		isCurrent: false,
		...overrides,
	};
}

describe('SessionSecuritySection (#1680)', () => {
	it('renders active sessions with device, browser, and IP', () => {
		renderWithProviders(
			<SessionSecuritySection
				sessions={[
					makeSession({ id: 'current', isCurrent: true, device: 'iPhone 15' }),
					makeSession({ id: 'other', device: 'Office PC' }),
				]}
				onRevokeSession={vi.fn()}
				onRevokeAllOtherSessions={vi.fn()}
			/>
		);

		expect(
			screen.getByRole('heading', { name: /active sessions/i })
		).toBeInTheDocument();
		expect(screen.getByTestId('session-row-current')).toHaveTextContent(
			'iPhone 15'
		);
		expect(screen.getByTestId('session-current-badge-current')).toHaveTextContent(
			'This device'
		);
		expect(screen.getByTestId('session-row-other')).toHaveTextContent(
			'Chrome 121 · 203.0.113.10'
		);
		expect(
			screen.getByTestId('session-not-revokable-current')
		).toBeInTheDocument();
	});

	it('shows a loading skeleton', () => {
		renderWithProviders(
			<SessionSecuritySection
				sessions={[]}
				isLoading
				onRevokeSession={vi.fn()}
				onRevokeAllOtherSessions={vi.fn()}
			/>
		);

		expect(screen.getByTestId('session-security-loading')).toBeInTheDocument();
		expect(
			screen.queryByTestId('session-security-list')
		).not.toBeInTheDocument();
	});

	it('shows an empty state when there are no sessions', () => {
		renderWithProviders(
			<SessionSecuritySection
				sessions={[]}
				onRevokeSession={vi.fn()}
				onRevokeAllOtherSessions={vi.fn()}
			/>
		);

		expect(screen.getByTestId('session-security-empty')).toHaveTextContent(
			'No active sessions found'
		);
	});

	it('shows an error alert when sessions fail to load', () => {
		renderWithProviders(
			<SessionSecuritySection
				sessions={[]}
				isError
				onRevokeSession={vi.fn()}
				onRevokeAllOtherSessions={vi.fn()}
			/>
		);

		expect(screen.getByRole('alert')).toHaveTextContent(
			/couldn't load your active sessions/i
		);
	});

	it('confirms before revoking a single session', async () => {
		const user = userEvent.setup();
		const onRevokeSession = vi.fn();

		renderWithProviders(
			<SessionSecuritySection
				sessions={[
					makeSession({ id: 'current', isCurrent: true }),
					makeSession({ id: 'other', device: 'Office PC' }),
				]}
				onRevokeSession={onRevokeSession}
				onRevokeAllOtherSessions={vi.fn()}
			/>
		);

		await user.click(screen.getByTestId('revoke-session-other'));
		expect(screen.getByTestId('revoke-session-dialog')).toBeInTheDocument();
		expect(onRevokeSession).not.toHaveBeenCalled();

		await user.click(screen.getByTestId('revoke-session-confirm'));
		expect(onRevokeSession).toHaveBeenCalledWith('other');
	});

	it('cancels a pending session revoke', async () => {
		const user = userEvent.setup();
		const onRevokeSession = vi.fn();

		renderWithProviders(
			<SessionSecuritySection
				sessions={[makeSession({ id: 'other' })]}
				onRevokeSession={onRevokeSession}
				onRevokeAllOtherSessions={vi.fn()}
			/>
		);

		await user.click(screen.getByTestId('revoke-session-other'));
		await user.click(screen.getByTestId('revoke-session-cancel'));

		expect(onRevokeSession).not.toHaveBeenCalled();
		expect(
			screen.queryByTestId('revoke-session-dialog')
		).not.toBeInTheDocument();
	});

	it('confirms before revoking all other sessions', async () => {
		const user = userEvent.setup();
		const onRevokeAllOtherSessions = vi.fn();

		renderWithProviders(
			<SessionSecuritySection
				sessions={[
					makeSession({ id: 'current', isCurrent: true }),
					makeSession({ id: 'other' }),
				]}
				onRevokeSession={vi.fn()}
				onRevokeAllOtherSessions={onRevokeAllOtherSessions}
			/>
		);

		await user.click(screen.getByTestId('revoke-all-sessions-button'));
		expect(
			screen.getByTestId('revoke-all-sessions-dialog')
		).toBeInTheDocument();

		await user.click(screen.getByTestId('revoke-all-sessions-confirm'));
		expect(onRevokeAllOtherSessions).toHaveBeenCalledTimes(1);
	});

	it('hides revoke-all when only the current session exists', () => {
		renderWithProviders(
			<SessionSecuritySection
				sessions={[makeSession({ id: 'current', isCurrent: true })]}
				onRevokeSession={vi.fn()}
				onRevokeAllOtherSessions={vi.fn()}
			/>
		);

		expect(
			screen.queryByTestId('revoke-all-sessions-button')
		).not.toBeInTheDocument();
	});

	it('disables revoke actions while a revoke is in flight', () => {
		renderWithProviders(
			<SessionSecuritySection
				sessions={[
					makeSession({ id: 'current', isCurrent: true }),
					makeSession({ id: 'other' }),
				]}
				isRevoking
				onRevokeSession={vi.fn()}
				onRevokeAllOtherSessions={vi.fn()}
			/>
		);

		expect(screen.getByTestId('revoke-all-sessions-button')).toBeDisabled();
		expect(screen.getByTestId('revoke-session-other')).toBeDisabled();
	});
});
