import * as React from 'react';

import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';

export interface ConfirmDialogProps {
	open: boolean;
	title: string;
	/** States the consequence of confirming, so the user knows what will happen. */
	description: React.ReactNode;
	confirmLabel?: string;
	cancelLabel?: string;
	/**
	 * Marks the action as destructive: the confirm button uses the destructive
	 * variant and initial focus lands on Cancel so Enter/Space is safe.
	 */
	destructive?: boolean;
	onConfirm: () => void;
	onOpenChange: (open: boolean) => void;
}

/**
 * Shared confirmation dialog used in place of `window.confirm`.
 *
 * Built on the Radix `Dialog` primitive, so focus trapping, Escape to dismiss
 * and focus restoration are handled for us. Unlike `window.confirm`, the copy
 * is styleable, translatable and testable.
 */
export function ConfirmDialog({
	open,
	title,
	description,
	confirmLabel = 'Confirm',
	cancelLabel = 'Cancel',
	destructive = false,
	onConfirm,
	onOpenChange,
}: ConfirmDialogProps) {
	const cancelRef = React.useRef<HTMLButtonElement>(null);
	const confirmRef = React.useRef<HTMLButtonElement>(null);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				className="max-w-md"
				data-testid="confirm-dialog"
				onOpenAutoFocus={event => {
					// Radix would otherwise focus the close (X) button, which is
					// rendered before the dialog body.
					event.preventDefault();
					const target = destructive
						? cancelRef.current
						: confirmRef.current;
					target?.focus();
				}}
			>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button
						ref={cancelRef}
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}
						data-testid="confirm-dialog-cancel"
					>
						{cancelLabel}
					</Button>
					<Button
						ref={confirmRef}
						type="button"
						variant={destructive ? 'destructive' : 'default'}
						onClick={onConfirm}
						data-testid="confirm-dialog-confirm"
					>
						{confirmLabel}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
