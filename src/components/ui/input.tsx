import * as React from 'react';
import { cn } from '../../lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'h-11 w-full rounded-xl border border-zinc-700/70 bg-zinc-900/70 px-4 text-sm text-zinc-100 shadow-inner transition-all placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400',
        className,
      )}
      {...props}
    />
  ),
);

Input.displayName = 'Input';

