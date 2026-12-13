'use client';

import { ListFilter, MoreVertical, Pencil, Plus, Trash2 } from 'lucide-react';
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
  Dropdown,
  DropdownItem,
  DropdownSeparator,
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
          icon={<ListFilter className="h-5 w-5" />}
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
          <div className="rounded-2xl border border-danger/30 bg-danger/10 p-6 text-sm text-danger">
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
              <Card
                key={list.id}
                className="flex flex-col justify-between transition-shadow duration-150 hover:shadow-pop"
              >
                <CardHeader className="mb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grad-soft flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-accent shadow-sm">
                        <ListFilter className="h-4 w-4" />
                      </span>
                      <CardTitle className="truncate">{list.name}</CardTitle>
                    </div>
                    {canEdit && (
                      <Dropdown
                        trigger={
                          <button
                            type="button"
                            aria-label={`Actions for ${list.name}`}
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent-soft hover:text-accent"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        }
                      >
                        <DropdownItem onClick={() => openEdit(list)}>
                          <Pencil className="h-4 w-4" />
                          Edit list
                        </DropdownItem>
                        <DropdownSeparator />
                        <DropdownItem
                          danger
                          onClick={() => void deleteList.mutateAsync(list.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete list
                        </DropdownItem>
                      </Dropdown>
                    )}
                  </div>
                  <CardDescription>
                    {list.description || 'No description'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="info">
                      {list.leadCount.toLocaleString()} leads
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Created {new Date(list.createdAt).toLocaleDateString()}
                    </span>
                  </div>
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
              <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                {formError}
              </div>
            )}
            <FormField
              label="List name *"
              htmlFor="list-name"
              hint="Shown in lead filters and campaign targeting."
            >
              <Input
                id="list-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Series A Founders"
              />
            </FormField>
            <FormField
              label="Description"
              htmlFor="list-desc"
              hint="Optional context to help teammates understand this segment."
            >
              <Textarea
                id="list-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional notes about this segment..."
              />
            </FormField>
            <div className="flex justify-end gap-2 border-t border-border pt-4">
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
