import { Check, ChevronDown, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import {
	getActiveLanguage,
	setLanguage,
	SUPPORTED_LANGUAGES,
} from '@/lib/i18n';

export interface LanguageSwitcherProps {
	className?: string;
}

/**
 * Language switcher for the primary navigation.
 *
 * Persists the explicit choice through `setLanguage` and re-renders translated
 * content immediately because `useTranslation` subscribes to i18next.
 */
export function LanguageSwitcher({ className }: LanguageSwitcherProps) {
	const { t, i18n } = useTranslation();
	const currentLanguage = getActiveLanguage(
		i18n.resolvedLanguage ?? i18n.language
	);
	const currentLabel = t(`language.${currentLanguage}`);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<button
					type="button"
					aria-label={t('language.switcherAria', {
						language: currentLabel,
					})}
					data-testid="language-switcher-trigger"
					className={cn(
						'inline-flex items-center gap-1.5 rounded-md p-1.5 text-sm transition-colors duration-200',
						className
					)}
				>
					<Globe className="size-4" aria-hidden="true" />
					<span className="font-mono text-[11px] font-bold uppercase tracking-wider">
						{currentLanguage}
					</span>
					<ChevronDown className="size-3.5" aria-hidden="true" />
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="end"
				className="w-44"
				data-testid="language-switcher-menu"
			>
				<DropdownMenuLabel>{t('language.label')}</DropdownMenuLabel>
				{SUPPORTED_LANGUAGES.map(language => (
					<DropdownMenuItem
						key={language}
						role="menuitemradio"
						aria-checked={currentLanguage === language}
						data-testid={`language-switcher-option-${language}`}
						onSelect={() => {
							void setLanguage(language);
						}}
						className="cursor-pointer"
					>
						<span className="flex-1">{t(`language.${language}`)}</span>
						{currentLanguage === language && (
							<Check
								className="size-4 text-blue-600"
								aria-hidden="true"
							/>
						)}
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export default LanguageSwitcher;
