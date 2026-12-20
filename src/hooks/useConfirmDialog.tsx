import { useCallback, useEffect, useRef, useState } from 'react';

import {
	ConfirmDialog,
	type ConfirmDialogProps,
} from '@/components/ui/confirm-dialog';

export type ConfirmDialogOptions = Omit<
	ConfirmDialogProps,
	'open' | 'onConfirm' | 'onOpenChange'
>;

interface PendingConfirmation {
	options: ConfirmDialogOptions;
	resolve: (confirmed: boolean) => void;
}

/**
 * Promise-based replacement for `window.confirm`.
 *
 * Call `confirm(options)` from an event handler and await the boolean result;
 * render the returned `confirmDialog` element once in the component tree.
 * Confirm resolves `true`, while Cancel, Escape and the close button resolve
 * `false`.
 *
 * ```tsx
 * const { confirm, confirmDialog } = useConfirmDialog();
 *
 * const handleDelete = async () => {
 *   const confirmed = await confirm({
 *     title: 'Delete rule?',
 *     description: 'The rule will stop running. This cannot be undone.',
 *     confirmLabel: 'Delete rule',
 *     destructive: true,
 *   });
 *   if (confirmed) deleteRule();
 * };
 *
 * return (
 *   <>
 *     <button onClick={() => void handleDelete()}>Delete</button>
 *     {confirmDialog}
 *   </>
 * );
 * ```
 */
export function useConfirmDialog() {
	const [pending, setPending] = useState<PendingConfirmation | null>(null);
	const pendingRef = useRef<PendingConfirmation | null>(null);

	// Resolve anything still open if the host component unmounts mid-dialog.
	useEffect(
		() => () => {
			pendingRef.current?.resolve(false);
			pendingRef.current = null;
		},
		[]
	);

	const confirm = useCallback((options: ConfirmDialogOptions) => {
		// A newer request supersedes an older one; settle the old promise as
		// cancelled so its caller never hangs.
		pendingRef.current?.resolve(false);

		return new Promise<boolean>(resolve => {
			const next: PendingConfirmation = { options, resolve };
			pendingRef.current = next;
			setPending(next);
		});
	}, []);

	const settle = useCallback((confirmed: boolean) => {
		const current = pendingRef.current;
		if (!current) return;
		pendingRef.current = null;
		setPending(null);
		current.resolve(confirmed);
	}, []);

	const confirmDialog = pending ? (
		<ConfirmDialog
			open
			{...pending.options}
			onConfirm={() => settle(true)}
			onOpenChange={open => {
				if (!open) settle(false);
			}}
		/>
	) : null;

	return { confirm, confirmDialog };
}
