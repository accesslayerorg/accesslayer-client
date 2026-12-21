import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import LanguageSwitcher from '../LanguageSwitcher';
import i18n, { initI18n, setLanguage } from '@/lib/i18n';

describe('LanguageSwitcher', () => {
	beforeEach(async () => {
		localStorage.clear();
		await initI18n();
	});

	afterEach(async () => {
		await setLanguage('en');
		localStorage.clear();
	});

	it('renders the active language', () => {
		render(<LanguageSwitcher />);

		expect(screen.getByTestId('language-switcher-trigger')).toHaveTextContent(
			'en'
		);
		expect(
			screen.getByRole('button', {
				name: 'Change language. Current language: English',
			})
		).toBeInTheDocument();
	});

	it('switches to Spanish, persists the choice and updates the document language', async () => {
		const user = userEvent.setup();
		render(<LanguageSwitcher />);

		await user.click(screen.getByTestId('language-switcher-trigger'));
		await user.click(
			await screen.findByTestId('language-switcher-option-es')
		);

		await waitFor(() => expect(i18n.resolvedLanguage).toBe('es'));

		expect(localStorage.getItem('al:lang')).toBe('es');
		expect(document.documentElement.lang).toBe('es');
		expect(screen.getByTestId('language-switcher-trigger')).toHaveTextContent(
			'es'
		);
	});

	it('offers English, Spanish and French', async () => {
		const user = userEvent.setup();
		render(<LanguageSwitcher />);

		await user.click(screen.getByTestId('language-switcher-trigger'));

		expect(
			await screen.findByTestId('language-switcher-option-en')
		).toHaveTextContent('English');
		expect(
			screen.getByTestId('language-switcher-option-es')
		).toHaveTextContent('Español');
		expect(
			screen.getByTestId('language-switcher-option-fr')
		).toHaveTextContent('Français');
	});

	it('switches to French without a page reload', async () => {
		const user = userEvent.setup();
		render(<LanguageSwitcher />);

		await user.click(screen.getByTestId('language-switcher-trigger'));
		await user.click(
			await screen.findByTestId('language-switcher-option-fr')
		);

		await waitFor(() => expect(i18n.resolvedLanguage).toBe('fr'));

		expect(document.documentElement.lang).toBe('fr');
		expect(screen.getByTestId('language-switcher-trigger')).toHaveTextContent(
			'fr'
		);
	});
});
