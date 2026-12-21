// src/components/common/SendTipDialog.tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

const MAX_MESSAGE_LENGTH = 140;

export interface SendTipDialogProps {
	open: boolean;
	creatorName: string;
	onOpenChange: (open: boolean) => void;
	onSend: (amount: number, message: string | null) => Promise<void> | void;
	isSubmitting?: boolean;
}

const SendTipDialog: React.FC<SendTipDialogProps> = ({
	open,
	creatorName,
	onOpenChange,
	onSend,
	isSubmitting = false,
}) => {
	const [amountText, setAmountText] = useState('1');
	const [message, setMessage] = useState('');
	const [touched, setTouched] = useState(false);
	const amountInputRef = useRef<HTMLInputElement | null>(null);

	const messageLength = useMemo(() => message.length, [message]);
	const overLimit = messageLength > MAX_MESSAGE_LENGTH;

	useEffect(() => {
		if (open) {
			setAmountText('1');
			setMessage('');
			setTouched(false);
		}
	}, [open]);

	const handleAmountChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		setAmountText(event.target.value);
		setTouched(true);
	};

	const handleAmountBlur = () => {
		setTouched(true);
	};

	const parsedAmount = useMemo(() => {
		const normalized = amountText.trim();
		if (!normalized) return NaN;
		return Number(normalized);
	}, [amountText]);

	const validationError = useMemo((): string | null => {
		const normalized = amountText.trim();
		if (!normalized) return 'Please enter a tip amount.';
		if (!Number.isFinite(parsedAmount)) return 'Amount must be a valid number.';
		if (parsedAmount <= 0) return 'Amount must be greater than zero.';
		if (overLimit) return `Message is too long (${messageLength}/${MAX_MESSAGE_LENGTH}).`;
		return null;
	}, [amountText, parsedAmount, overLimit, messageLength]);

	const amountValid = validationError === null && !overLimit;
	const showError = touched && validationError !== null;

	const remaining = MAX_MESSAGE_LENGTH - messageLength;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				className="max-w-md"
				showCloseButton={!isSubmitting}
				showEscapeHint={!isSubmitting}
				onOpenAutoFocus={event => {
					event.preventDefault();
					amountInputRef.current?.focus();
				}}
				onCloseAutoFocus={event => {
					event.preventDefault();
				}}
			>
				<DialogHeader>
					<DialogTitle>Send Tip</DialogTitle>
					<DialogDescription>
						Tip {creatorName} to show your support. Any amount helps.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-3">
					<div className="text-sm text-white/70">Amount</div>
					<input
						ref={amountInputRef}
						inputMode="decimal"
						value={amountText}
						onChange={handleAmountChange}
						onBlur={handleAmountBlur}
						disabled={isSubmitting}
						placeholder="e.g. 5"
						aria-label="Tip amount"
						aria-describedby={
							showError ? 'send-tip-amount-error' : undefined
						}
						aria-invalid={showError || undefined}
						data-testid="send-tip-dialog-amount"
						className={cn(
							'w-full rounded-xl border bg-white/[0.04] px-3 py-2 text-white outline-none transition-colors',
							'border-white/10 focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/15',
							showError ? 'border-red-500/60' : ''
						)}
					/>
					{showError && (
						<p
							id="send-tip-amount-error"
							role="alert"
							className="text-xs text-red-300"
							data-testid="send-tip-dialog-amount-error"
						>
							{validationError}
						</p>
					)}
				</div>

				<div className="space-y-2">
					<div className="flex items-center justify-between text-sm text-white/70">
						<label>Message (optional)</label>
						<span className="font-mono text-xs">
							{messageLength}/{MAX_MESSAGE_LENGTH}
						</span>
					</div>
					<Textarea
						value={message}
						onChange={event => setMessage(event.target.value)}
						onBlur={() => setTouched(true)}
						disabled={isSubmitting}
						maxLength={MAX_MESSAGE_LENGTH}
						placeholder="Add an optional on-chain message…"
						aria-label="Tip message"
						data-testid="send-tip-dialog-message"
						className={cn(
							'border-white/10 focus:border-amber-500/50',
							overLimit ? 'border-red-500/60' : ''
						)}
					/>
					{overLimit && (
						<p className="text-xs text-red-300" data-testid="send-tip-message-limit-error">
							Message exceeds {MAX_MESSAGE_LENGTH} characters.
						</p>
					)}
					<p className="text-xs text-white/45">
						{remaining} characters remaining
					</p>
				</div>

				<DialogFooter className="sm:justify-between">
					<Button
						type="button"
						variant="ghost"
						onClick={() => onOpenChange(false)}
						disabled={isSubmitting}
						data-testid="send-tip-dialog-cancel"
					>
						Cancel
					</Button>
					<Button
						type="button"
						onClick={() => {
							void onSend(parsedAmount, message || null);
						}}
						disabled={!amountValid || isSubmitting}
						aria-busy={isSubmitting || undefined}
						data-testid="send-tip-dialog-send"
					>
						Send Tip
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};

export default SendTipDialog;
