import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export interface ConfirmDialogProps {
	open: boolean;
	title: string;
	description: string;
	confirmLabel?: string;
	cancelLabel?: string;
	destructive?: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}

export function ConfirmDialog({
	open,
	title,
	description,
	confirmLabel = 'Confirm',
	cancelLabel = 'Cancel',
	destructive = false,
	onConfirm,
	onCancel,
}: ConfirmDialogProps) {
	return (
		<Dialog
			open={open}
			onOpenChange={next => {
				if (!next) onCancel();
			}}
		>
			<DialogContent
				showCloseButton={false}
				onOpenAutoFocus={event => {
					if (!destructive) return;
					event.preventDefault();
					const root = event.currentTarget as HTMLElement;
					root
						.querySelector<HTMLButtonElement>('[data-confirm-cancel]')
						?.focus();
				}}
			>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						data-confirm-cancel=""
						onClick={onCancel}
					>
						{cancelLabel}
					</Button>
					<Button
						type="button"
						variant={destructive ? 'destructive' : 'default'}
						onClick={onConfirm}
					>
						{confirmLabel}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
