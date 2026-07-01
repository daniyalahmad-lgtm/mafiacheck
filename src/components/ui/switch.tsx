import { cn } from '../../lib/utils';

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  disabled?: boolean;
}

export const Switch = ({ checked, onCheckedChange, id, disabled }: SwitchProps) => (
  <button
    id={id}
    role="switch"
    aria-checked={checked}
    type="button"
    disabled={disabled}
    onClick={() => onCheckedChange(!checked)}
    className={cn(
      'relative inline-flex h-7 w-12 items-center rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400',
      checked
        ? 'border-rose-400/70 bg-gradient-to-r from-rose-600 to-red-900'
        : 'border-zinc-600 bg-zinc-800/80',
      disabled && 'cursor-not-allowed opacity-50',
    )}
  >
    <span
      className={cn(
        'ml-1 block h-5 w-5 rounded-full bg-zinc-100 transition-transform duration-200',
        checked ? 'translate-x-5' : 'translate-x-0',
      )}
    />
  </button>
);

