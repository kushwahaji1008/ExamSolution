import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  description?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, description, id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
      <label htmlFor={inputId} className="inline-flex cursor-pointer items-start gap-2.5 select-none">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className={cn(
            'mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800',
            className,
          )}
          {...props}
        />
        {(label || description) && (
          <div>
            {label && <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>}
            {description && <span className="block text-xs text-slate-500 dark:text-slate-400">{description}</span>}
          </div>
        )}
      </label>
    );
  },
);
Checkbox.displayName = 'Checkbox';
