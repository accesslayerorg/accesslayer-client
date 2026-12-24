import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import {
	BottomSheet,
	BottomSheetContent,
	BottomSheetDescription,
	BottomSheetHandle,
	BottomSheetTitle,
} from '@/components/ui/bottom-sheet';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useTradeDialogController } from './tradeDialog/hooks/useTradeDialogController';
import TradeDialogBody from './tradeDialog/TradeDialogBody';
import TradeDialogActions from './tradeDialog/TradeDialogActions';
import TradeDialogShortcutHint from './tradeDialog/TradeDialogShortcutHint';
import TradeConfirmationStep from './tradeDialog/TradeConfirmationStep';
import type { TradeDialogProps } from './tradeDialog/tradeDialog.types';

// Public API is unchanged (#1610): existing imports keep working.
export type {
	TradeSide,
	TradeDialogProps,
} from './tradeDialog/tradeDialog.types';

/**
 * Buy, sell, stake and transfer dialog. State and calculations live in the
 * hooks under `./tradeDialog/hooks`, and the views in `./tradeDialog/`
 * (#1610). Renders a bottom sheet on mobile and a dialog elsewhere.
 */
const TradeDialog: React.FC<TradeDialogProps> = props => {
	const controller = useTradeDialogController(props);
	const isMobile = useIsMobile();
	const { open, onOpenChange } = props;
	const { isBusy, title, description, amountInputRef, triggerElementRef } =
		controller;

	const contentHandlers = {
		onOpenAutoFocus: (event: Event) => {
			event.preventDefault();
			amountInputRef.current?.focus();
		},
		onCloseAutoFocus: (event: Event) => {
			event.preventDefault();
			triggerElementRef.current?.focus();
		},
		onEscapeKeyDown: (event: KeyboardEvent) => {
			if (isBusy) event.preventDefault();
		},
		onInteractOutside: (event: Event) => {
			if (isBusy) event.preventDefault();
		},
	};

	if (isMobile) {
		return (
			<>
				<BottomSheet
					open={open}
					onOpenChange={next => !isBusy && onOpenChange(next)}
				>
					<BottomSheetContent
						className="max-h-[calc(100dvh-80px)] overflow-y-auto"
						enableDrag={!isBusy}
						hideCloseButton={isBusy}
						{...contentHandlers}
					>
						<BottomSheetHandle />
						<div className="flex flex-col gap-2 text-center sm:text-left mb-4">
							<BottomSheetTitle className="text-lg leading-none font-semibold">
								{title}
							</BottomSheetTitle>
							<BottomSheetDescription className="text-muted-foreground text-sm">
								{description}
							</BottomSheetDescription>
						</div>
						<TradeDialogBody controller={controller} />
						<div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
							<TradeDialogActions controller={controller} isMobile />
						</div>
					</BottomSheetContent>
				</BottomSheet>
				<TradeConfirmationStep controller={controller} />
			</>
		);
	}

	return (
		<>
			<Dialog
				open={open}
				onOpenChange={next => !isBusy && onOpenChange(next)}
			>
				<DialogContent
					className="max-w-md"
					showCloseButton={!isBusy}
					showEscapeHint={!isBusy}
					{...contentHandlers}
				>
					<DialogHeader>
						<DialogTitle>{title}</DialogTitle>
						<DialogDescription>{description}</DialogDescription>
					</DialogHeader>

					<TradeDialogBody controller={controller} />

					{/*
					 * Focus order is intentional: amount input → Cancel → Confirm.
					 * That matches the visual left-to-right reading order in the
					 * footer (`sm:justify-between` puts Cancel on the left, Confirm
					 * on the right) and keeps the destructive action one Tab away
					 * from the primary action so users always pass through Cancel
					 * before reaching Confirm. The covering test in
					 * `__tests__/TradeDialog.focusOrder.test.tsx` guards this.
					 */}
					<DialogFooter className="sm:justify-between">
						<TradeDialogActions controller={controller} />
					</DialogFooter>

					<TradeDialogShortcutHint />
				</DialogContent>
			</Dialog>
			<TradeConfirmationStep controller={controller} />
		</>
	);
};

export default TradeDialog;
