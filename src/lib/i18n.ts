import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enCommon from '@/locales/en/common.json';
import esCommon from '@/locales/es/common.json';
import frCommon from '@/locales/fr/common.json';

export const LANGUAGE_STORAGE_KEY = 'al:lang';

export const SUPPORTED_LANGUAGES = ['en', 'es', 'fr'] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

/**
 * Resolves a BCP-47 tag to a supported base language. Regional variants such
 * as `es-MX` and `fr-CA` map to their base language.
 */
export function normalizeLanguageTag(
	tag: string | null | undefined
): SupportedLanguage | null {
	if (!tag) return null;
	const base = tag.toLowerCase().split(/[-_]/)[0];
	return isSupportedLanguage(base) ? base : null;
}

export function isSupportedLanguage(
	value: unknown
): value is SupportedLanguage {
	return (
		typeof value === 'string' &&
		(SUPPORTED_LANGUAGES as readonly string[]).includes(value)
	);
}

export function getActiveLanguage(language?: string | null): SupportedLanguage {
	return normalizeLanguageTag(language) ?? DEFAULT_LANGUAGE;
}

function readStoredLanguage(): SupportedLanguage | null {
	if (typeof window === 'undefined') return null;
	try {
		const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
		return normalizeLanguageTag(stored);
	} catch {
		return null;
	}
}

function persistLanguage(language: SupportedLanguage): void {
	if (typeof window === 'undefined') return;
	try {
		window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
	} catch {
		// Storage can be unavailable (private mode); the in-memory language
		// still applies for the current session.
	}
}

/**
 * Restores the saved preference, then falls back to the browser language and
 * finally to English.
 */
export function detectInitialLanguage(): SupportedLanguage {
	const stored = readStoredLanguage();
	if (stored) return stored;

	if (typeof navigator !== 'undefined') {
		const primary = normalizeLanguageTag(navigator.language);
		if (primary) return primary;

		for (const candidate of navigator.languages ?? []) {
			const normalized = normalizeLanguageTag(candidate);
			if (normalized) return normalized;
		}
	}

	return DEFAULT_LANGUAGE;
}

export function applyDocumentLanguage(language: string): void {
	if (typeof document === 'undefined') return;
	document.documentElement.lang = getActiveLanguage(language);
}

export function initI18n(
	language: SupportedLanguage = detectInitialLanguage()
) {
	const initialized = i18n.use(initReactI18next).init({
		resources: {
			en: { common: enCommon },
			es: { common: esCommon },
			fr: { common: frCommon },
		},
		lng: language,
		fallbackLng: DEFAULT_LANGUAGE,
		supportedLngs: SUPPORTED_LANGUAGES,
		defaultNS: 'common',
		ns: ['common'],
		interpolation: {
			escapeValue: false,
		},
		returnNull: false,
		returnEmptyString: false,
		initAsync: false,
		saveMissing: false,
		react: {
			useSuspense: false,
		},
	});

	applyDocumentLanguage(language);
	return initialized;
}

/**
 * Switches the active language, persists the explicit choice and updates the
 * document language attribute.
 */
export async function setLanguage(
	language: string
): Promise<SupportedLanguage> {
	const next = normalizeLanguageTag(language) ?? DEFAULT_LANGUAGE;
	await i18n.changeLanguage(next);
	persistLanguage(next);
	applyDocumentLanguage(next);
	return next;
}

i18n.on('languageChanged', applyDocumentLanguage);

void initI18n();

export default i18n;
