const KBD_CLASS =
	'rounded border border-white/10 bg-white/[0.04] px-1 py-0.5 font-mono text-[10px]';

/** Keyboard shortcut legend shown under the desktop dialog (#1610). */
export default function TradeDialogShortcutHint() {
	return (
		<div
			className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-white/5 pt-3 text-[11px] text-white/30"
			aria-hidden="true"
			data-testid="trade-dialog-shortcut-hint"
		>
			<span className="flex items-center gap-1">
				<kbd className={KBD_CLASS}>Enter</kbd>
				confirm
			</span>
			<span className="flex items-center gap-1">
				<kbd className={KBD_CLASS}>Esc</kbd>
				close
			</span>
			<span className="flex items-center gap-1">
				<kbd className={KBD_CLASS}>+</kbd>
				<kbd className={KBD_CLASS}>-</kbd>
				adjust
			</span>
		</div>
	);
}
