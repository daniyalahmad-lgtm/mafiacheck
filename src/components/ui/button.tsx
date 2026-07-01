import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:pointer-events-none disabled:opacity-40',
  {
    variants: {
      variant: {
        default:
          'border-rose-500/40 bg-gradient-to-br from-rose-600/95 to-red-900/95 text-zinc-50 shadow-[0_10px_40px_rgba(239,68,68,0.25)] hover:brightness-110',
        secondary:
          'border-zinc-600/50 bg-zinc-900/70 text-zinc-100 backdrop-blur-lg hover:border-zinc-400/70 hover:bg-zinc-800/80',
        ghost: 'border-transparent bg-transparent text-zinc-300 hover:bg-zinc-800/70 hover:text-zinc-100',
        danger:
          'border-red-500/60 bg-gradient-to-br from-red-700/90 to-red-950 text-red-50 shadow-[0_14px_40px_rgba(153,27,27,0.4)] hover:brightness-110',
      },
      size: {
        default: 'h-11 px-5',
        sm: 'h-9 rounded-lg px-3',
        lg: 'h-12 px-7 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
);
Button.displayName = 'Button';

export { Button };

