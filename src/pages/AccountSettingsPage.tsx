import { Bell, BellRing, Settings, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { useProfileStore } from '@/hooks/useProfileStore';
import { useSessions } from '@/hooks/useSessions';
import { useNavigationTiming } from '@/hooks/useNavigationTiming';
import SessionSecuritySection from '@/components/settings/SessionSecuritySection';
import MyTicketsSection from '@/components/settings/MyTicketsSection';
import AddressBookPanel from '@/components/settings/AddressBookPanel';
import MotionSettingsSection from '@/components/settings/MotionSettingsSection';
import TickerSettingsSection from '@/components/settings/TickerSettingsSection';
import EmbeddedWalletSection from '@/components/settings/EmbeddedWalletSection';
import DisplaySettingsSection from '@/components/settings/DisplaySettingsSection';
import TimezoneSetting from '@/components/settings/TimezoneSetting';

/**
 * Account settings page (#1111).
 *
 * Currently hosts the session security dashboard. Additional account
 * sections can be added here as the settings surface grows.
 */
export default function AccountSettingsPage() {
	useNavigationTiming('account-settings');

	const profile = useProfileStore(state => state.profile);
	const userId = profile?.id ?? '';

	const {
		sessions,
		isLoading,
		isError,
		isRevoking,
		revokeSession,
		revokeAllOtherSessions,
	} = useSessions(userId);

	return (
		<main className="mx-auto max-w-3xl px-6 py-16">
			<div className="mb-8 flex items-center gap-3">
				<Settings className="size-6 text-foreground" aria-hidden="true" />
				<h1 className="font-jakarta text-2xl font-semibold">
					Account settings
				</h1>
			</div>

			<Link
				to="/settings/notifications"
				className="mb-6 flex items-center gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-accent/40"
			>
				<BellRing className="size-5 text-foreground" aria-hidden="true" />
				<span>
					<span className="block text-sm font-medium text-foreground">
						Notification preferences
					</span>
					<span className="mt-0.5 block text-xs text-muted-foreground">
						Manage your on-chain alert settings
					</span>
				</span>
			</Link>

			<Link
				to="/settings/alerts"
				className="mb-6 flex items-center gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-accent/40"
			>
				<Bell className="size-5 text-foreground" aria-hidden="true" />
				<span>
					<span className="block text-sm font-medium text-foreground">
						Price alerts
					</span>
					<span className="mt-0.5 block text-xs text-muted-foreground">
						Edit thresholds, pause or delete key price alerts
					</span>
				</span>
			</Link>

			<Link
				to="/settings/recovery"
				className="mb-6 flex items-center gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-accent/40"
			>
				<ShieldCheck
					className="size-5 text-foreground"
					aria-hidden="true"
				/>
				<span>
					<span className="block text-sm font-medium text-foreground">
						Social recovery
					</span>
					<span className="mt-0.5 block text-xs text-muted-foreground">
						Choose guardians who can help you recover a lost wallet
					</span>
				</span>
			</Link>

			<SessionSecuritySection
				sessions={sessions}
				isLoading={isLoading}
				isError={isError}
				isRevoking={isRevoking}
				onRevokeSession={revokeSession}
				onRevokeAllOtherSessions={revokeAllOtherSessions}
				className="mb-6"
			/>

			<EmbeddedWalletSection className="mb-6" />

			<DisplaySettingsSection className="mb-6" />

			<AddressBookPanel className="mb-6" />

			<MotionSettingsSection className="mb-6" />

			<TickerSettingsSection className="mb-6" />

			<TimezoneSetting className="mb-6" />

			<MyTicketsSection />
		</main>
	);
}
