import { useCallback, useRef } from 'react';
import type { MutateOptions, UseMutationResult } from '@tanstack/react-query';

export function useGuardedMutation<
	TData = unknown,
	TError = unknown,
	TVariables = void,
	TContext = unknown,
>(
	mutation: UseMutationResult<TData, TError, TVariables, TContext>
): UseMutationResult<TData, TError, TVariables, TContext> {
	const inFlightRef = useRef<Promise<TData> | null>(null);

	const mutateAsync = useCallback(
		(
			variables: TVariables,
			options?: MutateOptions<TData, TError, TVariables, TContext>
		): Promise<TData> => {
			if (inFlightRef.current) {
				return inFlightRef.current;
			}

			const run = mutation.mutateAsync(variables, options).finally(() => {
				inFlightRef.current = null;
			});
			inFlightRef.current = run;
			return run;
		},
		[mutation]
	);

	const mutate = useCallback(
		(
			variables: TVariables,
			options?: MutateOptions<TData, TError, TVariables, TContext>
		): void => {
			if (inFlightRef.current) return;
			void mutateAsync(variables, options).catch(() => {});
		},
		[mutateAsync]
	);

	return { ...mutation, mutate, mutateAsync };
}
