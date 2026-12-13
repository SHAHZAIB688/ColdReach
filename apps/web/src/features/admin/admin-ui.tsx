'use client';

import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button, Dialog } from '@/components/ui';
import { ApiError } from '@/lib/api-client';

/** Shared error surface so every admin page reports failures consistently. */
export function AdminErrorBanner({
  error,
  fallback,
}: {
  error: unknown;
  fallback: string;
}) {
  const message = error instanceof ApiError ? error.message : fallback;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-red-500/25 bg-red-500/10 p-5 text-sm text-red-600 shadow-card dark:text-red-400">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

/**
 * Confirmation gate for destructive or privilege-changing administrative
 * actions. Every suspension, reactivation, and role change is confirmed here
 * before the request is issued.
 */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  tone = 'danger',
  pending = false,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  pending?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title} description={description} className="max-w-md">
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          variant={tone === 'danger' ? 'danger' : 'primary'}
          onClick={onConfirm}
          disabled={pending}
        >
          {pending ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

/** Debounces a rapidly changing value (e.g. a search box) before it is queried. */
export function useDebouncedValue<TValue>(value: TValue, delayMs = 300): TValue {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
