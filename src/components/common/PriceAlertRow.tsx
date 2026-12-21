import { useState } from 'react';
import {
	Check,
	Pencil,
	Trash2,
	TrendingUp,
	TrendingDown,
	X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/utils/time.utils';
import { STROOPS_PER_XLM } from '@/constants/stellar';
import { Switch } from '@/components/ui/switch';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { PriceAlert } from '@/types/priceAlert.types';

interface PriceAlertRowProps {
	alert: PriceAlert;
	onDelete: (id: string) => void;
	onToggle: (id: string) => void;
	onSaveThreshold: (id: string, thresholdStroops: number) => void;
}

export default function PriceAlertRow({
	alert,
	onDelete,
	onToggle,
	onSaveThreshold,
}: PriceAlertRowProps) {
	const thresholdXlm = alert.thresholdStroops / STROOPS_PER_XLM;
	const isAbove = alert.direction === 'above';
	const isActive = alert.active !== false;
	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [saved, setSaved] = useState(false);
	const [confirmingDelete, setConfirmingDelete] = useState(false);

	function startEditing() {
		setDraft(String(thresholdXlm));
		setError(null);
		setSaved(false);
		setEditing(true);
	}

	function save() {
		const value = Number(draft);
		if (!Number.isFinite(value) || value <= 0) {
			setError('Enter a threshold above 0 XLM.');
			return;
		}
		onSaveThreshold(alert.id, Math.round(value * STROOPS_PER_XLM));
		setEditing(false);
		setError(null);
		setSaved(true);
	}

	return (
		<li className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
			<div className="flex min-w-0 flex-col gap-0.5">
				<span className="truncate text-sm font-medium text-foreground">
					{alert.creatorTitle}
				</span>
				<div className="flex flex-wrap items-center gap-2">
					<span
						className={cn(
							'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium',
							isAbove
								? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
								: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
						)}
					>
						{isAbove ? (
							<TrendingUp className="size-3" aria-hidden="true" />
						) : (
							<TrendingDown className="size-3" aria-hidden="true" />
						)}
						{isAbove ? 'Above' : 'Below'} {thresholdXlm.toFixed(4)} XLM
					</span>
					<span className="text-xs text-muted-foreground">
						{isActive ? 'Active' : 'Paused'}
					</span>
					{saved && !editing && (
						<span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
							Saved
						</span>
					)}
				</div>
				{editing ? (
					<div className="mt-1 flex flex-wrap items-center gap-2">
						<label className="sr-only" htmlFor={`threshold-${alert.id}`}>
							Threshold in XLM for {alert.creatorTitle}
						</label>
						<input
							id={`threshold-${alert.id}`}
							type="number"
							min="0"
							step="any"
							value={draft}
							onChange={e => setDraft(e.target.value)}
							className="w-28 rounded-lg border border-border bg-background px-2 py-1 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
						/>
						<span className="text-xs text-muted-foreground">XLM</span>
						<button
							type="button"
							onClick={save}
							aria-label={`Save threshold for ${alert.creatorTitle}`}
							className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-500/10 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
						>
							<Check className="size-4" aria-hidden="true" />
						</button>
						<button
							type="button"
							onClick={() => setEditing(false)}
							aria-label={`Cancel editing threshold for ${alert.creatorTitle}`}
							className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary/50"
						>
							<X className="size-4" aria-hidden="true" />
						</button>
						{error && (
							<span role="alert" className="text-xs text-destructive">
								{error}
							</span>
						)}
					</div>
				) : (
					<span className="text-xs text-muted-foreground">
						Last triggered:{' '}
						{alert.lastTriggeredAt
							? formatRelativeTime(alert.lastTriggeredAt)
							: 'Never'}
					</span>
				)}
			</div>

			<div className="flex shrink-0 items-center gap-1">
				<Switch
					checked={isActive}
					onCheckedChange={() => onToggle(alert.id)}
					aria-label={`${isActive ? 'Pause' : 'Resume'} alert for ${alert.creatorTitle}`}
				/>
				<button
					type="button"
					onClick={startEditing}
					aria-label={`Edit threshold for ${alert.creatorTitle}`}
					className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
				>
					<Pencil className="size-4" aria-hidden="true" />
				</button>
				<button
					type="button"
					onClick={() => setConfirmingDelete(true)}
					aria-label={`Delete alert for ${alert.creatorTitle}`}
					className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus:outline-none focus:ring-2 focus:ring-destructive/50"
				>
					<Trash2 className="size-4" aria-hidden="true" />
				</button>
			</div>

			<Dialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Delete this price alert?</DialogTitle>
						<DialogDescription>
							The {isAbove ? 'above' : 'below'} {thresholdXlm.toFixed(4)}{' '}
							XLM alert for {alert.creatorTitle} will be removed and
							price monitoring for it will stop.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setConfirmingDelete(false)}
						>
							Cancel
						</Button>
						<Button
							type="button"
							variant="destructive"
							onClick={() => {
								setConfirmingDelete(false);
								onDelete(alert.id);
							}}
						>
							Delete alert
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</li>
	);
}
