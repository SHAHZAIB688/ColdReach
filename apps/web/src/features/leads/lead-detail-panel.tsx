'use client';

import {
  ExternalLink,
  History,
  ListFilter,
  Pencil,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { LeadItem, LeadListItem, LeadStatus } from '@coldreach/shared';

import { Badge, Button, Input, Select } from '@/components/ui';
import {
  useAddLeadsToList,
  useDeleteLead,
  useLeadVerificationHistory,
  useRemoveLeadsFromList,
  useUpdateLead,
  useVerifyLead,
} from './use-leads';

export function LeadDetailPanel({
  lead,
  workspaceId,
  lists,
  canEdit,
  onClose,
  onEdit,
}: {
  lead: LeadItem | null;
  workspaceId: string | null;
  lists: LeadListItem[];
  canEdit: boolean;
  onClose: () => void;
  onEdit: (lead: LeadItem) => void;
}) {
  const updateLead = useUpdateLead(workspaceId);
  const deleteLead = useDeleteLead(workspaceId);
  const addLeadsToList = useAddLeadsToList(workspaceId);
  const removeLeadsFromList = useRemoveLeadsFromList(workspaceId);
  const verifyLead = useVerifyLead(workspaceId);
  const { data: verificationHistory = [] } = useLeadVerificationHistory(
    workspaceId,
    lead?.id ?? null,
  );

  const [newTag, setNewTag] = useState('');
  const [selectedListId, setSelectedListId] = useState('');

  if (!lead) return null;

  const fullName =
    [lead.firstName, lead.lastName].filter(Boolean).join(' ') || lead.email;
  const initials = fullName.slice(0, 2).toUpperCase();

  const handleStatusChange = async (status: LeadStatus) => {
    await updateLead.mutateAsync({ leadId: lead.id, input: { status } });
  };

  const handleAddTag = async () => {
    const trimmed = newTag.trim();
    if (!trimmed) return;
    await updateLead.mutateAsync({
      leadId: lead.id,
      input: { tags: [...lead.tags, trimmed] },
    });
    setNewTag('');
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    await updateLead.mutateAsync({
      leadId: lead.id,
      input: { tags: lead.tags.filter((t) => t !== tagToRemove) },
    });
  };

  const handleAddToList = async () => {
    if (!selectedListId) return;
    await addLeadsToList.mutateAsync({
      listId: selectedListId,
      leadIds: [lead.id],
    });
    setSelectedListId('');
  };

  const handleDelete = async () => {
    await deleteLead.mutateAsync(lead.id);
    onClose();
  };

  const availableLists = lists.filter(
    (l) => !lead.lists.some((member) => member.id === l.id),
  );

  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-border bg-surface shadow-pop">
      <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grad-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white">
            {initials}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold tracking-tight text-foreground">
              {fullName}
            </h2>
            <p className="truncate text-sm text-muted-foreground">{lead.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {canEdit && (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onEdit(lead)}
                aria-label="Edit lead"
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void handleDelete()}
                disabled={deleteLead.isPending}
                aria-label="Delete lead"
              >
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail panel"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent-soft hover:text-accent"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto p-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2 rounded-2xl border border-border bg-surface-muted/50 p-3">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Status
            </span>
            {canEdit ? (
              <Select
                value={lead.status}
                onChange={(e) =>
                  void handleStatusChange(e.target.value as LeadStatus)
                }
              >
                <option value="NEW">New</option>
                <option value="CONTACTED">Contacted</option>
                <option value="REPLIED">Replied</option>
                <option value="BOUNCED">Bounced</option>
                <option value="UNSUBSCRIBED">Unsubscribed</option>
              </Select>
            ) : (
              <div>
                <Badge>{lead.status}</Badge>
              </div>
            )}
          </div>
          <div className="space-y-2 rounded-2xl border border-border bg-surface-muted/50 p-3">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Verification
            </span>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Badge
                variant={
                  lead.verificationStatus === 'VALID'
                    ? 'success'
                    : lead.verificationStatus === 'INVALID'
                      ? 'danger'
                      : lead.verificationStatus === 'RISKY'
                        ? 'warning'
                        : lead.verificationStatus === 'PENDING'
                          ? 'info'
                          : 'default'
                }
              >
                {lead.verificationStatus}
              </Badge>
              {canEdit && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void verifyLead.mutateAsync(lead.id)}
                  disabled={verifyLead.isPending}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verify
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-border bg-surface-muted/50 p-4 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Company</span>
            <span className="font-medium text-foreground">
              {lead.companyName ?? '—'}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Job Title</span>
            <span className="font-medium text-foreground">
              {lead.jobTitle ?? '—'}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Country</span>
            <span className="font-medium text-foreground">
              {lead.country ?? '—'}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Website</span>
            <span className="truncate font-medium text-foreground">
              {lead.website ?? '—'}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">LinkedIn</span>
            {lead.linkedinUrl ? (
              <a
                href={lead.linkedinUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
              >
                Profile <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span>—</span>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Tag className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Tags
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {lead.tags.length === 0 ? (
              <span className="text-xs text-muted-foreground">No tags</span>
            ) : (
              lead.tags.map((tag) => (
                <Badge key={tag}>
                  {tag}
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveTag(tag)}
                      className="ml-1 text-muted-foreground hover:text-foreground"
                      aria-label={`Remove tag ${tag}`}
                    >
                      ×
                    </button>
                  )}
                </Badge>
              ))
            )}
          </div>
          {canEdit && (
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="Add tag..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddTag();
                  }
                }}
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void handleAddTag()}
                disabled={updateLead.isPending}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <ListFilter className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Lists
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {lead.lists.length === 0 ? (
              <span className="text-xs text-muted-foreground">
                Not in any list
              </span>
            ) : (
              lead.lists.map((list) => (
                <Badge key={list.id} variant="info">
                  {list.name}
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        void removeLeadsFromList.mutateAsync({
                          listId: list.id,
                          leadIds: [lead.id],
                        })
                      }
                      className="ml-1 hover:opacity-75"
                      aria-label={`Remove from ${list.name}`}
                    >
                      ×
                    </button>
                  )}
                </Badge>
              ))
            )}
          </div>
          {canEdit && availableLists.length > 0 && (
            <div className="flex gap-2">
              <Select
                value={selectedListId}
                onChange={(e) => setSelectedListId(e.target.value)}
              >
                <option value="">Add to list...</option>
                {availableLists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name}
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void handleAddToList()}
                disabled={!selectedListId || addLeadsToList.isPending}
              >
                Add
              </Button>
            </div>
          )}
        </div>

        {verificationHistory.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <History className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Verification History
              </span>
            </div>
            <div className="space-y-2 rounded-2xl border border-border bg-surface-muted/50 p-3 text-xs">
              {verificationHistory.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="space-y-1 border-b border-border pb-2 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge>{item.status}</Badge>
                    <span className="text-muted-foreground">
                      {new Date(item.checkedAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-muted-foreground">
                    {item.reason ?? 'Checked'} · MX: {item.mxFound ? 'Yes' : 'No'} ·
                    Disposable: {item.isDisposable ? 'Yes' : 'No'} · Role:{' '}
                    {item.isRoleBased ? 'Yes' : 'No'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {lead.customFields && Object.keys(lead.customFields).length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Custom Fields
              </span>
            </div>
            <div className="space-y-1.5 rounded-2xl border border-border bg-surface-muted/50 p-3 text-xs">
              {Object.entries(lead.customFields).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2">
                  <span className="text-muted-foreground">{k}</span>
                  <span className="font-medium text-foreground">
                    {String(v ?? '—')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
