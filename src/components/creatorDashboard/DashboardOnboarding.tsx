import OnboardingChecklistCard from '@/components/creator/OnboardingChecklistCard';
import { useCreatorWhitelist } from '@/hooks/useCreatorWhitelist';
import { useCreatorOnboardingChecklist } from '@/hooks/useCreatorOnboardingChecklist';
import type { DashboardSectionProps } from './types';

type DashboardOnboardingProps = Pick<
	DashboardSectionProps,
	'keyId' | 'creator'
>;

/**
 * Setup checklist for newly created keys (#1248). Status is derived from the
 * same query entries the settings panels write to, so it updates live.
 * Rendered for the key's creator only.
 */
export default function DashboardOnboarding({
	keyId,
	creator,
}: DashboardOnboardingProps) {
	const { entries, isLoading } = useCreatorWhitelist(keyId, creator);
	const checklist = useCreatorOnboardingChecklist({
		keyId,
		enabled: true,
		whitelistEntryCount: entries.length,
		isWhitelistLoading: isLoading,
	});

	return <OnboardingChecklistCard keyId={keyId} checklist={checklist} />;
}
