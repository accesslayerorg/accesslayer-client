import SettingsProfileSections from './SettingsProfileSections';
import SettingsTradingSections from './SettingsTradingSections';
import SettingsVestingSections from './SettingsVestingSections';
import type { DashboardSectionProps } from './types';

/** Settings tab (#1611): composes the profile, trading and vesting groups. */
export default function SettingsSection(props: DashboardSectionProps) {
	return (
		<div
			className="space-y-8"
			id="profile-panel-settings"
			role="tabpanel"
			aria-labelledby="profile-tab-settings"
			data-testid="dashboard-settings-panel"
		>
			<SettingsProfileSections {...props} />
			<SettingsTradingSections {...props} />
			{props.isKeyCreator && <SettingsVestingSections {...props} />}
		</div>
	);
}
