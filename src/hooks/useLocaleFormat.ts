import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
	formatLocaleDate,
	formatLocaleDateTime,
	formatLocaleKeyPrice,
	formatLocaleNumber,
	formatLocalePercent,
	resolveLocale,
} from '@/lib/localeFormat';

/**
 * Returns locale-aware formatters bound to the active i18next language.
 *
 * The hook subscribes through `useTranslation`, so components re-render and
 * re-format numbers and dates immediately when the language changes.
 */
export function useLocaleFormat() {
	const { i18n } = useTranslation();

	return useMemo(() => {
		const locale = resolveLocale(i18n.resolvedLanguage ?? i18n.language);

		return {
			locale,
			formatNumber: (
				value: number | null | undefined,
				options?: Intl.NumberFormatOptions
			) => formatLocaleNumber(value, options, locale),
			formatPercent: (
				value: number | null | undefined,
				options?: Parameters<typeof formatLocalePercent>[1]
			) => formatLocalePercent(value, options, locale),
			formatKeyPrice: (stroops: number | null | undefined) =>
				formatLocaleKeyPrice(stroops, locale),
			formatDate: (
				value: Parameters<typeof formatLocaleDate>[0],
				options?: Intl.DateTimeFormatOptions
			) => formatLocaleDate(value, options, locale),
			formatDateTime: (
				value: Parameters<typeof formatLocaleDateTime>[0],
				options?: Intl.DateTimeFormatOptions
			) => formatLocaleDateTime(value, options, locale),
		};
	}, [i18n.resolvedLanguage, i18n.language]);
}

export default useLocaleFormat;
