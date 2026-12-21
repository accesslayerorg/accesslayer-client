import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n, {
	detectInitialLanguage,
	getActiveLanguage,
	initI18n,
	setLanguage,
	type SupportedLanguage,
} from '@/lib/i18n';
import en from '@/locales/en/common.json';
import es from '@/locales/es/common.json';
import fr from '@/locales/fr/common.json';

const originalLanguageDescriptor = Object.getOwnPropertyDescriptor(
	window.navigator,
	'language'
);
const originalLanguagesDescriptor = Object.getOwnPropertyDescriptor(
	window.navigator,
	'languages'
);

function setBrowserLanguage(
	language: string,
	languages: string[] = [language]
) {
	Object.defineProperty(window.navigator, 'language', {
		configurable: true,
		value: language,
	});
	Object.defineProperty(window.navigator, 'languages', {
		configurable: true,
		value: languages,
	});
}

function flattenKeys(value: unknown, prefix = ''): string[] {
	if (value === null || typeof value !== 'object') return [prefix];
	return Object.entries(value as Record<string, unknown>).flatMap(
		([key, child]) => flattenKeys(child, prefix ? `${prefix}.${key}` : key)
	);
}

describe('i18n', () => {
	beforeEach(async () => {
		localStorage.clear();
		setBrowserLanguage('en-US');
		await initI18n();
	});

	afterEach(async () => {
		await setLanguage('en');
		localStorage.clear();
	});

	afterAll(() => {
		if (originalLanguageDescriptor) {
			Object.defineProperty(
				window.navigator,
				'language',
				originalLanguageDescriptor
			);
		}
		if (originalLanguagesDescriptor) {
			Object.defineProperty(
				window.navigator,
				'languages',
				originalLanguagesDescriptor
			);
		}
	});

	describe('detectInitialLanguage', () => {
		it('prefers a saved supported language from localStorage', () => {
			localStorage.setItem('al:lang', 'fr');
			expect(detectInitialLanguage()).toBe('fr');
		});

		it('normalizes a saved regional language tag', () => {
			localStorage.setItem('al:lang', 'fr-FR');
			expect(detectInitialLanguage()).toBe('fr');
		});

		it('ignores an unsupported saved language and falls back to the browser', () => {
			localStorage.setItem('al:lang', 'de');
			setBrowserLanguage('es-MX');
			expect(detectInitialLanguage()).toBe('es');
		});

		it('detects the language from the browser locale', () => {
			setBrowserLanguage('fr-CA');
			expect(detectInitialLanguage()).toBe('fr');
		});

		it('falls back to English for unsupported browser locales', () => {
			setBrowserLanguage('de-DE');
			expect(detectInitialLanguage()).toBe('en');
		});

		it('uses a supported language from the browser preference list', () => {
			setBrowserLanguage('de-DE', ['de-DE', 'es-ES', 'en-US']);
			expect(detectInitialLanguage()).toBe('es');
		});
	});

	describe('getActiveLanguage', () => {
		it('normalizes regional variants to a supported language', () => {
			expect(getActiveLanguage('es-419')).toBe('es');
			expect(getActiveLanguage('fr-FR')).toBe('fr');
			expect(getActiveLanguage('en-GB')).toBe('en');
		});

		it('falls back to English for unsupported or missing languages', () => {
			expect(getActiveLanguage('de-DE')).toBe('en');
			expect(getActiveLanguage(undefined)).toBe('en');
		});
	});

	describe('initI18n', () => {
		it('restores the saved language and translates immediately', async () => {
			localStorage.setItem('al:lang', 'es');

			await initI18n();

			expect(i18n.resolvedLanguage).toBe('es');
			expect(document.documentElement.lang).toBe('es');
			expect(i18n.t('nav.marketplace')).toBe('Mercado');
			expect(i18n.t('discovery.title')).toBe(
				'Encuentra oportunidades activas'
			);
		});

		it('detects the browser language when no preference is saved', async () => {
			setBrowserLanguage('fr-CA');

			await initI18n();

			expect(i18n.resolvedLanguage).toBe('fr');
			expect(document.documentElement.lang).toBe('fr');
			expect(i18n.t('nav.discover')).toBe('Découvrir');
		});

		it('falls back to English when the saved language is unsupported', async () => {
			localStorage.setItem('al:lang', 'de');

			await initI18n();

			expect(i18n.resolvedLanguage).toBe('en');
			expect(document.documentElement.lang).toBe('en');
			expect(i18n.t('nav.marketplace')).toBe('Marketplace');
		});
	});

	describe('setLanguage', () => {
		it('persists the choice, updates the document language and translations', async () => {
			await setLanguage('fr');

			expect(localStorage.getItem('al:lang')).toBe('fr');
			expect(document.documentElement.lang).toBe('fr');
			expect(i18n.t('nav.marketplace')).toBe('Marché');
			expect(i18n.t('swap.title.buy')).toBe('Acheter des clés');
			expect(i18n.t('swap.confirm.buy')).toBe("Confirmer l'achat");
		});

		it('switches back to English', async () => {
			await setLanguage('es');
			await setLanguage('en');

			expect(localStorage.getItem('al:lang')).toBe('en');
			expect(document.documentElement.lang).toBe('en');
			expect(i18n.t('nav.marketplace')).toBe('Marketplace');
		});

		it('falls back to English for unsupported languages', async () => {
			await setLanguage('de' as SupportedLanguage);

			expect(i18n.resolvedLanguage).toBe('en');
			expect(document.documentElement.lang).toBe('en');
			expect(localStorage.getItem('al:lang')).toBe('en');
		});

		it('falls back to English when a key is missing from the active catalog', async () => {
			i18n.addResourceBundle('en', 'fallbackTest', {
				onlyInEnglish: 'English fallback value',
			});
			i18n.addResourceBundle('es', 'fallbackTest', {});

			await setLanguage('es');

			expect(i18n.t('onlyInEnglish', { ns: 'fallbackTest' })).toBe(
				'English fallback value'
			);

			i18n.removeResourceBundle('en', 'fallbackTest');
			i18n.removeResourceBundle('es', 'fallbackTest');
		});
	});

	describe('translation catalogs', () => {
		it('contains the same keys in English, Spanish and French', () => {
			const enKeys = flattenKeys(en).sort();
			const esKeys = flattenKeys(es).sort();
			const frKeys = flattenKeys(fr).sort();

			expect(esKeys).toEqual(enKeys);
			expect(frKeys).toEqual(enKeys);
		});

		it('does not contain empty translations', () => {
			for (const catalog of [en, es, fr]) {
				for (const [key, value] of Object.entries(
					catalog as Record<string, unknown>
				)) {
					if (typeof value === 'string') {
						expect(value.trim(), key).not.toBe('');
					}
				}
			}
		});
	});
});
