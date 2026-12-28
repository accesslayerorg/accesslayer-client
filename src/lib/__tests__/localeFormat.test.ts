import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n, { initI18n, setLanguage } from '@/lib/i18n';
import {
	formatLocaleDate,
	formatLocaleDateTime,
	formatLocaleKeyPrice,
	formatLocaleNumber,
	formatLocalePercent,
	resolveLocale,
} from '@/lib/localeFormat';
import { useLocaleFormat } from '@/hooks/useLocaleFormat';

describe('locale-aware formatting', () => {
	beforeEach(async () => {
		localStorage.clear();
		await initI18n();
	});

	afterEach(async () => {
		await setLanguage('en');
		localStorage.clear();
	});

	it('resolves supported locales and falls back to English', () => {
		expect(resolveLocale('fr-CA')).toBe('fr');
		expect(resolveLocale('es-MX')).toBe('es');
		expect(resolveLocale('de-DE')).toBe('en');
	});

	it('formats numbers with the active locale', () => {
		expect(formatLocaleNumber(1234.5, undefined, 'en')).toBe(
			new Intl.NumberFormat('en').format(1234.5)
		);
		expect(formatLocaleNumber(1234.5, undefined, 'fr')).toBe(
			new Intl.NumberFormat('fr').format(1234.5)
		);
		expect(formatLocaleNumber(1234.5, undefined, 'es')).toBe(
			new Intl.NumberFormat('es').format(1234.5)
		);
		expect(formatLocaleNumber(1234.5, undefined, 'fr')).not.toBe(
			formatLocaleNumber(1234.5, undefined, 'en')
		);
	});

	it('formats key prices with a locale-specific decimal separator', () => {
		expect(formatLocaleKeyPrice(15_500_000, 'en')).toBe('1.55 XLM');
		expect(formatLocaleKeyPrice(15_500_000, 'fr')).toBe('1,55 XLM');
		expect(formatLocaleKeyPrice(15_500_000, 'es')).toBe('1,55 XLM');
	});

	it('formats percentages with the active locale', () => {
		expect(formatLocalePercent(12.5, { signed: true }, 'en')).toBe('+12.5%');
		expect(formatLocalePercent(12.5, { signed: true }, 'fr')).toBe('+12,5%');
	});

	it('formats dates with the active locale', () => {
		const date = new Date(2026, 0, 15, 12, 30, 0);
		const options: Intl.DateTimeFormatOptions = {
			year: 'numeric',
			month: 'long',
			day: 'numeric',
		};

		expect(formatLocaleDate(date, options, 'en')).toBe(
			new Intl.DateTimeFormat('en', options).format(date)
		);
		expect(formatLocaleDate(date, options, 'fr')).toBe(
			new Intl.DateTimeFormat('fr', options).format(date)
		);
		expect(formatLocaleDate(date, options, 'es')).toBe(
			new Intl.DateTimeFormat('es', options).format(date)
		);
		expect(formatLocaleDate(date, options, 'fr')).not.toBe(
			formatLocaleDate(date, options, 'en')
		);
	});

	it('formats date and time with the active locale', () => {
		const date = new Date(2026, 0, 15, 12, 30, 0);
		const options: Intl.DateTimeFormatOptions = {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
		};

		expect(formatLocaleDateTime(date, options, 'es')).toBe(
			new Intl.DateTimeFormat('es', options).format(date)
		);
	});

	it('returns an em dash for missing values', () => {
		expect(formatLocaleNumber(null, undefined, 'en')).toBe('—');
		expect(formatLocaleKeyPrice(undefined, 'en')).toBe('—');
		expect(formatLocalePercent(null, undefined, 'en')).toBe('—');
		expect(formatLocaleDate(null, undefined, 'en')).toBe('—');
	});

	it('reformats when the active language changes', async () => {
		const { result } = renderHook(() => useLocaleFormat());

		expect(result.current.locale).toBe('en');
		expect(result.current.formatNumber(1234.5)).toBe(
			new Intl.NumberFormat('en').format(1234.5)
		);

		await act(async () => {
			await setLanguage('fr');
		});

		expect(i18n.resolvedLanguage).toBe('fr');
		expect(result.current.locale).toBe('fr');
		expect(result.current.formatNumber(1234.5)).toBe(
			new Intl.NumberFormat('fr').format(1234.5)
		);
		expect(result.current.formatKeyPrice(15_500_000)).toBe('1,55 XLM');
	});
});
