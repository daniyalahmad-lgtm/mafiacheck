import { cn } from '../../lib/utils';

interface SliderProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
}

export const Slider = ({ value, onChange, min = 0, max = 1, step = 0.01, className }: SliderProps) => (
  <input
    type="range"
    min={min}
    max={max}
    step={step}
    value={value}
    onChange={(event) => onChange(Number(event.target.value))}
    className={cn(
      'h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-700 accent-rose-500',
      className,
    )}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuenow={value}
  />
);

