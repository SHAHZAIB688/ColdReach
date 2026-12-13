'use client';

import { ListFilter, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { LeadListItem } from '@coldreach/shared';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  FormField,
  Input,
  MetricCardSkeleton,
  Textarea,
} from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';
import {
  useCreateLeadList,
  useDeleteLeadList,
  useLeadLists,
  useUpdateLeadList,
} from '@/features/leads/use-leads';
import { ApiError } from '@/lib/api-client';

export default function LeadListsPage() {
  const { data: session } = useSession();
  const activeWorkspace = session?.workspaces.find(
    (w) => w.id === session.activeWorkspaceId,
  );
  const workspaceId = activeWorkspace?.id ?? null;
  const canEdit =
    activeWorkspace?.role === 'OWNER' ||
    activeWorkspace?.role === 'ADMIN' ||
    activeWorkspace?.role === 'MEMBER';

  const { data: lists = [], isLoading, isError, error } = useLeadLists(workspaceId);
  const createList = useCreateLeadList(workspaceId);
  const updateList = useUpdateLeadList(workspaceId);
  const deleteList = useDeleteLeadList(workspaceId);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingList, setEditingList] = useState<LeadListItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const openCreate = () => {
    setEditingList(null);
    setName('');
    setDescription('');
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (list: LeadListItem) => {
    setEditingList(list);
    setName(list.name);
    setDescription(list.description ?? '');
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);
    if (!name.trim()) {
      setFormError('List name is required.');
      return;
    }
    try {
      if (editingList) {
        await updateList.mutateAsync({
          listId: editingList.id,
          input: { name: name.trim(), description: description.trim() || null },
        });
      } else {
        await createList.mutateAsync({
          name: name.trim(),
          description: description.trim() || null,
        });
      }
      setDialogOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Unable to save lead list.',
      );
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Lead Lists"
          description="Organize workspace prospects into reusable outreach segments."
          actions={
            canEdit && (
              <Button onClick={openCreate} disabled={!workspaceId}>
                <Plus className="h-4 w-4" />
                New list
              </Button>
            )
          }
        />

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <MetricCardSkeleton key={idx} />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-400">
            {error instanceof ApiError ? error.message : 'Unable to load lead lists.'}
          </div>
        ) : lists.length === 0 ? (
          <EmptyState
            icon={<ListFilter className="h-5 w-5" />}
            title="No lead lists yet"
            description="Create a list to group leads for future campaigns."
            action={
              canEdit ? (
                <Button onClick={openCreate}>Create lead list</Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lists.map((list) => (
              <Card key={list.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{list.name}</CardTitle>
                    {canEdit && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(list)}
                          aria-label={`Edit ${list.name}`}
                          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteList.mutateAsync(list.id)}
                          aria-label={`Delete ${list.name}`}
                          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <CardDescription>
                    {list.description || 'No description'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-between">
                  <Badge variant="info">
                    {list.leadCount.toLocaleString()} leads
                  </Badge>
                  <Link
                    href="/leads"
                    className="text-xs font-medium text-foreground hover:underline"
                  >
                    Manage in Leads →
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title={editingList ? 'Edit Lead List' : 'Create Lead List'}
          description="Group workspace leads into targeted segments."
        >
          <div className="space-y-4">
            {formError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
                {formError}
              </div>
            )}
            <FormField label="List name *" htmlFor="list-name">
              <Input
                id="list-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Series A Founders"
              />
            </FormField>
            <FormField label="Description" htmlFor="list-desc">
              <Textarea
                id="list-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional notes about this segment..."
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => void handleSave()}
                disabled={createList.isPending || updateList.isPending}
              >
                {editingList ? 'Save changes' : 'Create list'}
              </Button>
            </div>
          </div>
        </Dialog>
      </div>
    </AppShell>
  );
}
