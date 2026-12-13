'use client';

import { Building2, Check, ChevronDown, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { WorkspaceSummary } from '@coldreach/shared';

import { Badge } from '@/components/ui';
import { useSwitchWorkspace } from '@/features/workspaces/use-workspaces';

export function WorkspaceSwitcher({
  workspaces,
  activeWorkspaceId,
}: {
  workspaces: WorkspaceSummary[];
  activeWorkspaceId: string | null;
}) {
  const [open, setOpen] = useState(false);
  const switchWorkspace = useSwitchWorkspace();

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null;

  const handleSelect = async (workspaceId: string) => {
    setOpen(false);
    if (workspaceId !== activeWorkspace?.id) {
      await switchWorkspace.mutateAsync(workspaceId);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={switchWorkspace.isPending}
        className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
      >
        <Building2 className="h-4 w-4 text-muted-foreground" />
        <span className="max-w-[140px] truncate sm:max-w-[180px]">
          {activeWorkspace ? activeWorkspace.name : 'Select workspace'}
        </span>
        {activeWorkspace && <Badge>{activeWorkspace.role}</Badge>}
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-2 w-72 rounded-xl border border-border bg-surface p-1.5 shadow-lg">
          <div className="px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Workspaces
          </div>
          <div className="max-h-60 space-y-0.5 overflow-y-auto">
            {workspaces.length === 0 ? (
              <div className="px-2.5 py-2 text-xs text-muted-foreground">
                No workspaces yet.
              </div>
            ) : (
              workspaces.map((ws) => {
                const isActive = ws.id === activeWorkspace?.id;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => void handleSelect(ws.id)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{ws.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{ws.slug}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge>{ws.role}</Badge>
                      {isActive && <Check className="h-4 w-4 text-foreground" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
          <div className="mt-1 border-t border-border pt-1">
            <Link
              href="/workspaces/new"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Plus className="h-4 w-4" />
              Create workspace
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
