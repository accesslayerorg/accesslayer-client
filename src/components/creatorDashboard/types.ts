import type { Course } from '@/services/course.service';
import type { DashboardWalletAddress } from './dashboardConstants';

/** Props shared by every creator dashboard section (#1611). */
export interface DashboardSectionProps {
	keyId: string;
	creator: Course;
	address: DashboardWalletAddress;
	/** Whether the connected wallet created this key. */
	isKeyCreator: boolean;
}
