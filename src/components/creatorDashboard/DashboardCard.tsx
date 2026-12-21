import type { ReactNode } from 'react';
import { DASHBOARD_CARD_CLASS } from './dashboardConstants';

export interface DashboardCardProps {
	title: ReactNode;
	description: ReactNode;
	testId: string;
	id?: string;
	/** Gives the heading this id and labels the section with it. */
	headingId?: string;
	/** Bottom margin of the description; most cards use `mb-6`. */
	descriptionClassName?: string;
	children: ReactNode;
}

/** Card with a heading and description used by every dashboard section. */
export default function DashboardCard({
	title,
	description,
	testId,
	id,
	headingId,
	descriptionClassName = 'mb-6',
	children,
}: DashboardCardProps) {
	return (
		<section
			className={DASHBOARD_CARD_CLASS}
			id={id}
			aria-labelledby={headingId}
			data-testid={testId}
		>
			<h2
				id={headingId}
				className="mb-1 font-grotesque text-xl font-black tracking-tight"
			>
				{title}
			</h2>
			<p className={`${descriptionClassName} text-sm text-white/50`}>
				{description}
			</p>
			{children}
		</section>
	);
}
