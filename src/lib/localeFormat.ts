import { STROOPS_PER_XLM } from '@/constants/stellar';
import i18n, { DEFAULT_LANGUAGE, normalizeLanguageTag } from '@/lib/i18n';

export type LocaleInput = string | null | undefined;
export type LocaleDateInput = Date | string | number | null | undefined;

export function resolveLocale(locale?: LocaleInput): string {
	if (locale) return normalizeLanguageTag(locale) ?? DEFAULT_LANGUAGE;
	const active = i18n.resolvedLanguage ?? i18n.language;
	return normalizeLanguageTag(active) ?? DEFAULT_LANGUAGE;
}

export function formatLocaleNumber(
	value: number | null | undefined,
	options: Intl.NumberFormatOptions = {},
	locale?: LocaleInput
): string {
	if (value == null || !Number.isFinite(value)) return '—';
	return new Intl.NumberFormat(resolveLocale(locale), options).format(value);
}

export interface LocalePercentOptions {
	maximumFractionDigits?: number;
	minimumFractionDigits?: number;
	signed?: boolean;
	emptyPlaceholder?: string;
}

export function formatLocalePercent(
	value: number | null | undefined,
	options: LocalePercentOptions = {},
	locale?: LocaleInput
): string {
	const {
		maximumFractionDigits = 2,
		minimumFractionDigits = 0,
		signed = false,
		emptyPlaceholder = '—',
	} = options;

	if (value == null || !Number.isFinite(value)) {
		return emptyPlaceholder;
	}

	const formatted = formatLocaleNumber(
		value,
		{ maximumFractionDigits, minimumFractionDigits },
		locale
	);
	const sign = signed && value > 0 ? '+' : '';
	return `${sign}${formatted}%`;
}

/**
 * Locale-aware equivalent of `formatDisplayKeyPrice`, falling back to stroops
 * when the XLM value would round to zero at the display precision.
 */
export function formatLocaleKeyPrice(
	stroops: number | null | undefined,
	locale?: LocaleInput
): string {
	if (stroops == null || !Number.isFinite(stroops)) {
		return '—';
	}

	const xlm = stroops / STROOPS_PER_XLM;
	const formatted = formatLocaleNumber(
		xlm,
		{ maximumFractionDigits: 4, minimumFractionDigits: 0 },
		locale
	);
	const roundedXlm = Number(xlm.toFixed(4));

	if (stroops > 0 && roundedXlm === 0) {
		return `${formatLocaleNumber(stroops, {}, locale)} stroops`;
	}

	return `${formatted} XLM`;
}

function toValidDate(value: LocaleDateInput): Date | null {
	if (value == null) return null;
	const date = value instanceof Date ? value : new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

export function formatLocaleDate(
	value: LocaleDateInput,
	options: Intl.DateTimeFormatOptions = {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
	},
	locale?: LocaleInput
): string {
	const date = toValidDate(value);
	if (!date) return '—';
	return new Intl.DateTimeFormat(resolveLocale(locale), options).format(date);
}

export function formatLocaleDateTime(
	value: LocaleDateInput,
	options: Intl.DateTimeFormatOptions = {
		dateStyle: 'medium',
		timeStyle: 'short',
	},
	locale?: LocaleInput
): string {
	const date = toValidDate(value);
	if (!date) return '—';
	return new Intl.DateTimeFormat(resolveLocale(locale), options).format(date);
}
