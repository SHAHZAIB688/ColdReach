import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export function Tooltip({
  label,
  children,
  className,
  side = 'bottom',
}: {
  label: string;
  children: ReactNode;
  className?: string;
  side?: 'bottom' | 'right';
}) {
  return (
    <span className={cn('group relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-50 rounded-lg bg-foreground px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap text-background opacity-0 shadow-pop transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100',
          side === 'right'
            ? 'top-1/2 left-full ml-2 -translate-y-1/2'
            : 'top-full left-1/2 mt-2 -translate-x-1/2',
        )}
      >
        {label}
      </span>
    </span>
  );
}
