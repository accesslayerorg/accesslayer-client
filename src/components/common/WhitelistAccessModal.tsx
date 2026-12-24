import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Clock, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { creatorWhitelistService } from '@/services/creatorWhitelist.service';

const MAX_MESSAGE_LENGTH = 500;

interface WhitelistAccessModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	keyId: string;
	creatorName?: string;
	walletAddress?: string | null;
	onSuccess: () => void;
}

function getErrorMessage(error: unknown): string {
	return error instanceof Error
		? error.message
		: 'Could not submit your application. Please try again.';
}

/**
 * Modal for non-whitelisted wallets to request early access (#1591).
 */
export default function WhitelistAccessModal({
	open,
	onOpenChange,
	keyId,
	creatorName = 'this creator',
	walletAddress,
	onSuccess,
}: WhitelistAccessModalProps) {
	const [message, setMessage] = useState('');
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitted, setSubmitted] = useState(false);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const submitLockRef = useRef(false);

	useEffect(() => {
		if (!open) return;
		setMessage('');
		setSubmitted(false);
		setErrorMessage(null);
		submitLockRef.current = false;
	}, [open]);

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!walletAddress || isSubmitting || submitted || submitLockRef.current) {
			return;
		}
		if (message.length > MAX_MESSAGE_LENGTH) return;

		submitLockRef.current = true;
		setIsSubmitting(true);
		setErrorMessage(null);
		try {
			await creatorWhitelistService.applyForWhitelistAccess(keyId, {
				walletAddress,
				message: message.trim(),
			});
			setSubmitted(true);
			onSuccess();
		} catch (error) {
			setErrorMessage(getErrorMessage(error));
		} finally {
			submitLockRef.current = false;
			setIsSubmitting(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				className="border-white/10 bg-[#0b1728] text-white"
				data-testid="whitelist-access-modal"
			>
				<DialogHeader>
					<DialogTitle className="text-white">
						Apply for Access
					</DialogTitle>
					<DialogDescription className="text-white/60">
						Request whitelist access to {creatorName}. The creator will
						review your application.
					</DialogDescription>
				</DialogHeader>

				{submitted ? (
					<div className="space-y-4">
						<div
							role="status"
							data-testid="whitelist-apply-pending"
							className="flex items-start gap-2 rounded-xl border border-sky-400/30 bg-sky-400/10 px-4 py-3 text-sm text-sky-200"
						>
							<Clock
								className="mt-0.5 size-4 shrink-0"
								aria-hidden="true"
							/>
							<span>
								Application pending. Your request was sent to the
								creator for review.
							</span>
						</div>
						<DialogFooter>
							<Button type="button" onClick={() => onOpenChange(false)}>
								Done
							</Button>
						</DialogFooter>
					</div>
				) : !walletAddress ? (
					<div className="space-y-4">
						<p className="text-sm text-white/75">
							Connect your wallet to apply for access.
						</p>
						<DialogFooter>
							<Button type="button" onClick={() => onOpenChange(false)}>
								Close
							</Button>
						</DialogFooter>
					</div>
				) : (
					<form
						className="space-y-4"
						onSubmit={event => {
							void handleSubmit(event);
						}}
					>
						<div className="space-y-2">
							<label
								htmlFor="whitelist-apply-wallet"
								className="text-sm font-medium text-white/80"
							>
								Wallet address
							</label>
							<input
								id="whitelist-apply-wallet"
								data-testid="whitelist-apply-wallet"
								type="text"
								value={walletAddress}
								readOnly
								className="w-full rounded-xl border border-white/15 bg-white/[0.03] px-4 py-3 font-mono text-sm text-white/80 outline-none"
							/>
						</div>

						<div className="space-y-2">
							<label
								htmlFor="whitelist-apply-message"
								className="text-sm font-medium text-white/80"
							>
								Message to creator (optional)
							</label>
							<textarea
								id="whitelist-apply-message"
								data-testid="whitelist-apply-message"
								value={message}
								onChange={event => setMessage(event.target.value)}
								maxLength={MAX_MESSAGE_LENGTH}
								rows={4}
								placeholder="Tell the creator why you would like access"
								className="w-full resize-y rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3 text-white outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/20"
							/>
							<p
								className="text-right text-xs text-white/45"
								aria-live="polite"
							>
								{message.length}/{MAX_MESSAGE_LENGTH}
							</p>
						</div>

						{errorMessage ? (
							<p role="alert" className="text-sm text-rose-300">
								{errorMessage}
							</p>
						) : null}

						<DialogFooter>
							<Button
								type="button"
								variant="ghost"
								className="text-white/70 hover:text-white"
								onClick={() => onOpenChange(false)}
								disabled={isSubmitting}
							>
								Cancel
							</Button>
							<Button
								type="submit"
								data-testid="whitelist-apply-submit"
								disabled={
									!walletAddress ||
									isSubmitting ||
									message.length > MAX_MESSAGE_LENGTH
								}
								className="bg-amber-400 font-bold text-slate-950 hover:bg-amber-300"
							>
								{isSubmitting && (
									<Loader2
										className="size-4 animate-spin"
										aria-hidden="true"
									/>
								)}
								{isSubmitting ? 'Submitting…' : 'Submit Application'}
							</Button>
						</DialogFooter>
					</form>
				)}
			</DialogContent>
		</Dialog>
	);
}
