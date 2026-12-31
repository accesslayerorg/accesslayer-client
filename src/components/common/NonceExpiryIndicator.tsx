import React from 'react';
import { Clock, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface NonceExpiryIndicatorProps {
	nonce: string | null;
	formattedCountdown: string;
	remainingSeconds: number;
	isLoading: boolean;
	isRefreshing: boolean;
	error?: string | null;
	needsResignPrompt?: boolean;
	onRetry?: () => void;
	className?: string;
}

/**
 * Displays the active signing nonce TTL countdown, auto-refresh loading state,
 * and stale-nonce re-sign prompt inside trade modals.
 */
export const NonceExpiryIndicator: React.FC<NonceExpiryIndicatorProps> = ({
	nonce,
	formattedCountdown,
	remainingSeconds,
	isLoading,
	isRefreshing,
	error = null,
	needsResignPrompt = false,
	onRetry,
	className,
}) => {
	const isExpiringSoon = remainingSeconds > 0 && remainingSeconds <= 60;

	return (
		<div
			className={cn('space-y-2', className)}
			data-testid="nonce-expiry-indicator"
		>
			{needsResignPrompt && (
				<div
					role="alert"
					data-testid="nonce-resign-prompt"
					className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-200"
				>
					<AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
					<span>
						Your signing nonce was stale or expired. A fresh nonce has
						been loaded — please confirm to sign again.
					</span>
				</div>
			)}

			{isLoading || isRefreshing ? (
				<div
					role="status"
					data-testid="nonce-loading"
					className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/70"
				>
					<span className="flex items-center gap-2">
						<Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
						<span>
							{isRefreshing
								? 'Refreshing signing nonce…'
								: 'Fetching signing nonce…'}
						</span>
					</span>
				</div>
			) : error ? (
				<div
					role="alert"
					data-testid="nonce-error"
					className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
				>
					<span className="truncate">{error}</span>
					{onRetry && (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={onRetry}
							data-testid="nonce-retry-button"
							className="h-6 px-2 text-xs text-rose-100 hover:bg-rose-500/20"
						>
							<RefreshCw className="h-3 w-3 mr-1" />
							Retry
						</Button>
					)}
				</div>
			) : nonce ? (
				<div
					className={cn(
						'flex items-center justify-between rounded-lg border px-3 py-2 text-xs',
						isExpiringSoon
							? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
							: 'border-white/10 bg-white/[0.03] text-white/70'
					)}
				>
					<span className="flex items-center gap-1.5">
						<Clock
							className={cn(
								'h-3.5 w-3.5',
								isExpiringSoon ? 'text-amber-400' : 'text-white/50'
							)}
						/>
						<span>Signing nonce expires in</span>
					</span>
					<span
						data-testid="nonce-countdown"
						className={cn(
							'font-mono font-semibold tabular-nums',
							isExpiringSoon ? 'text-amber-300' : 'text-white/90'
						)}
					>
						{formattedCountdown}
					</span>
				</div>
			) : null}
		</div>
	);
};

export default NonceExpiryIndicator;
