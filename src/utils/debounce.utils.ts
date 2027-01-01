export interface DebouncedFunction<T extends (...args: never[]) => void> {
	(...args: Parameters<T>): void;
	cancel(): void;
	flush(): void;
	isPending(): boolean;
}

export function debounce<T extends (...args: never[]) => void>(
	fn: T,
	delayMs: number
): DebouncedFunction<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	let pendingArgs: Parameters<T> | undefined;

	const invoke = () => {
		timer = undefined;
		const args = pendingArgs;
		pendingArgs = undefined;
		if (args) {
			fn(...args);
		}
	};

	const debounced = (...args: Parameters<T>) => {
		pendingArgs = args;
		if (timer !== undefined) {
			clearTimeout(timer);
		}
		timer = setTimeout(invoke, delayMs);
	};

	debounced.cancel = () => {
		if (timer !== undefined) {
			clearTimeout(timer);
		}
		timer = undefined;
		pendingArgs = undefined;
	};

	debounced.flush = () => {
		if (timer === undefined) {
			return;
		}
		clearTimeout(timer);
		invoke();
	};

	debounced.isPending = () => timer !== undefined;

	return debounced as DebouncedFunction<T>;
}
