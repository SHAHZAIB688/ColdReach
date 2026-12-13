import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { Card } from './card';

export type StatCardTone = 'indigo' | 'violet' | 'cyan' | 'emerald' | 'rose';

const toneClasses: Record<StatCardTone, string> = {
  indigo: 'bg-accent-soft text-accent',
  violet: 'bg-tint-lavender text-accent-violet',
  cyan: 'bg-tint-cyan text-accent-cyan',
  emerald: 'bg-emerald-500/12 text-emerald-600',
  rose: 'bg-red-500/10 text-danger',
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'indigo',
  trend,
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  tone?: StatCardTone;
  trend?: { label: string; direction: 'up' | 'down' | 'flat' };
  className?: string;
}) {
  return (
    <Card className={cn('group p-5 transition-shadow hover:shadow-pop', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          {label}
        </p>
        {icon && (
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
              toneClasses[tone],
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3.5 text-[1.7rem] leading-none font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </p>
      {(hint || trend) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold',
                trend.direction === 'up' && 'bg-emerald-500/10 text-emerald-600',
                trend.direction === 'down' && 'bg-red-500/10 text-danger',
                trend.direction === 'flat' && 'bg-surface-muted text-muted-foreground',
              )}
            >
              {trend.direction === 'up' ? '▲' : trend.direction === 'down' ? '▼' : '—'}{' '}
              {trend.label}
            </span>
          )}
          {hint && <p className="text-xs leading-5 text-muted-foreground">{hint}</p>}
        </div>
      )}
    </Card>
  );
}
