import type { ButtonHTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'grad-primary text-accent-foreground shadow-[0_12px_26px_-14px_rgb(79_70_229_/_0.75)] hover:brightness-[1.07]',
  secondary:
    'border border-border bg-surface text-foreground shadow-sm hover:border-accent/30 hover:bg-surface-muted hover:text-accent',
  danger: 'bg-danger text-white shadow-sm hover:brightness-95',
  ghost: 'text-muted-foreground hover:bg-accent-soft hover:text-accent',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-3.5 text-sm',
  lg: 'h-10.5 px-5 text-sm',
  icon: 'h-9 w-9 px-0',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-[background-color,background-image,transform,box-shadow,color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  );
}

export function IconButton({
  label,
  className,
  ...props
}: ButtonProps & { label: string }) {
  return (
    <Button
      size="icon"
      variant="secondary"
      aria-label={label}
      className={className}
      {...props}
    />
  );
}
