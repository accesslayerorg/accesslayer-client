import * as React from 'react';
import { cn } from '@/lib/utils';

/* eslint-disable jsx-a11y/label-has-associated-control -- Consumers provide association through htmlFor or a nested control. */
function Label({ className, ...props }: React.ComponentProps<'label'>) {
	return (
		<label
			data-slot="label"
			className={cn(
				'text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
				className
			)}
			{...props}
		/>
	);
}

export { Label };
