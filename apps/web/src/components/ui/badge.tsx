import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info';

const badgeVariants: Record<BadgeVariant, string> = {
  default: 'bg-muted text-muted-foreground border-border',
  success:
    'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  warning:
    'bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-400',
  danger: 'bg-red-500/10 text-red-700 border-red-500/20 dark:text-red-400',
  info: 'bg-blue-500/10 text-blue-700 border-blue-500/20 dark:text-blue-400',
};

export function Badge({
  children,
  variant = 'default',
  className,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium',
        badgeVariants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
