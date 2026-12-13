import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  icon,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-end justify-between gap-4 sm:flex-nowrap sm:items-center',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="grad-soft hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-accent shadow-sm sm:flex">
            {icon}
          </span>
        )}
        <div className="min-w-0 space-y-1.5">
          {eyebrow && (
            <p className="text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">
              {eyebrow}
            </p>
          )}
          <h1 className="truncate text-[1.65rem] leading-tight font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          {description && (
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          {actions}
        </div>
      )}
    </div>
  );
}
