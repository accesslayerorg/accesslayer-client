import { useCallback, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';

export interface ConfirmOptions {
	title: string;
	description: string;
	confirmLabel?: string;
	cancelLabel?: string;
	destructive?: boolean;
}

export function useConfirmDialog() {
	const [open, setOpen] = useState(false);
	const [options, setOptions] = useState<ConfirmOptions>({
		title: '',
		description: '',
	});
	const resolverRef = useRef<((value: boolean) => void) | null>(null);

	const close = useCallback((value: boolean) => {
		setOpen(false);
		resolverRef.current?.(value);
		resolverRef.current = null;
	}, []);

	const confirm = useCallback((next: ConfirmOptions) => {
		setOptions(next);
		setOpen(true);
		return new Promise<boolean>(resolve => {
			resolverRef.current = resolve;
		});
	}, []);

	const dialog = (
		<ConfirmDialog
			open={open}
			title={options.title}
			description={options.description}
			confirmLabel={options.confirmLabel}
			cancelLabel={options.cancelLabel}
			destructive={options.destructive}
			onConfirm={() => close(true)}
			onCancel={() => close(false)}
		/>
	);

	return { confirm, dialog };
}
