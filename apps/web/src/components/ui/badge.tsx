import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info';

const badgeVariants: Record<BadgeVariant, string> = {
  default: 'bg-surface-muted text-muted-foreground border-border',
  success:
    'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300',
  warning: 'bg-amber-400/15 text-amber-700 border-amber-500/25 dark:text-amber-300',
  danger: 'bg-red-500/10 text-red-700 border-red-500/20 dark:text-red-300',
  info: 'bg-accent-soft text-accent border-accent/20',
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
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide',
        badgeVariants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
