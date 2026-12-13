'use client';

import {
  Inbox as InboxIcon,
  MailOpen,
  RefreshCw,
  User,
} from 'lucide-react';
import { useState } from 'react';
import type { ConversationStatus } from '@coldreach/shared';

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
  EmptyState,
  SearchInput,
  Select,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';
import {
  useConversationDetail,
  useConversations,
  useSyncReplies,
  useUpdateConversation,
} from '@/features/inbox/use-inbox';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';

export default function InboxPage() {
  const { data: session } = useSession();
  const activeWorkspace = session?.workspaces.find(
    (w) => w.id === session.activeWorkspaceId,
  );
  const workspaceId = activeWorkspace?.id ?? null;
  const canEdit =
    activeWorkspace?.role === 'OWNER' ||
    activeWorkspace?.role === 'ADMIN' ||
    activeWorkspace?.role === 'MEMBER';

  const [statusFilter, setStatusFilter] = useState<ConversationStatus | ''>('');
  const [readFilter, setReadFilter] = useState<'true' | 'false' | ''>('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const {
    data: conversations = [],
    isLoading,
    isError,
    error,
  } = useConversations(workspaceId, {
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(readFilter ? { isRead: readFilter } : {}),
    ...(search ? { search } : {}),
  });

  const activeConversationId =
    selectedId && conversations.some((c) => c.id === selectedId)
      ? selectedId
      : conversations[0]?.id ?? null;

  const { data: detail } = useConversationDetail(
    workspaceId,
    activeConversationId,
  );
  const updateConversation = useUpdateConversation(workspaceId);
  const syncReplies = useSyncReplies(workspaceId);

  const handleSelectConversation = async (id: string, isRead: boolean) => {
    setSelectedId(id);
    if (!isRead && canEdit) {
      await updateConversation.mutateAsync({
        conversationId: id,
        input: { isRead: true },
      });
    }
  };

  const handleSync = async () => {
    setSyncNotice(null);
    setSyncError(null);
    try {
      const res = await syncReplies.mutateAsync();
      const skippedText =
        res.skippedAccounts.length > 0
          ? ` (${res.skippedAccounts.length} skipped: ${res.skippedAccounts
              .map((s) => `${s.emailAddress} - ${s.reason}`)
              .join('; ')})`
          : '';
      setSyncNotice(
        `Synced ${res.accountsSynced} account(s): ${res.messagesIngested} new message(s), ${res.repliesMatched} reply match(es).${skippedText}`,
      );
    } catch (err) {
      setSyncError(
        err instanceof ApiError ? err.message : 'Unable to sync replies.',
      );
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Outreach"
          icon={<InboxIcon className="h-5 w-5" />}
          title="Inbox"
          description="Unified conversations from Gmail and Microsoft Graph sending accounts."
          actions={
            canEdit && (
              <Button
                variant="secondary"
                onClick={() => void handleSync()}
                disabled={!workspaceId || syncReplies.isPending}
              >
                <RefreshCw
                  className={cn(
                    'h-4 w-4',
                    syncReplies.isPending && 'animate-spin',
                  )}
                />
                {syncReplies.isPending ? 'Syncing...' : 'Sync replies'}
              </Button>
            )
          }
        />

        {syncNotice && (
          <div className="rounded-xl border border-success/25 bg-success/10 px-4 py-2.5 text-sm text-success">
            {syncNotice}
          </div>
        )}
        {syncError && (
          <div className="rounded-xl border border-danger/25 bg-danger/10 px-4 py-2.5 text-sm text-danger">
            {syncError}
          </div>
        )}

        {isLoading ? (
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <Card className="space-y-2 p-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-9 w-full rounded-xl" />
                ))}
              </Card>
            </div>
            <div className="lg:col-span-4">
              <Card className="space-y-3 p-4">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <Skeleton className="h-9 w-9 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-2/3" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </Card>
            </div>
            <div className="lg:col-span-5">
              <Card className="space-y-3">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3 w-56" />
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </Card>
            </div>
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-danger/25 bg-danger/10 p-6 text-sm text-danger">
            {error instanceof ApiError
              ? error.message
              : 'Unable to load inbox conversations.'}
          </div>
        ) : conversations.length === 0 ? (
          <EmptyState
            icon={<InboxIcon className="h-5 w-5" />}
            title="No conversations found"
            description="Replies synchronized from Gmail and Microsoft Graph accounts will appear here automatically."
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-12">
            <aside className="space-y-4 lg:col-span-3">
              <Card className="p-4">
                <Tabs
                  value={statusFilter}
                  onValueChange={(v) =>
                    setStatusFilter(v as ConversationStatus | '')
                  }
                  defaultValue=""
                  className="space-y-3"
                >
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                    Folders
                  </p>
                  <TabsList className="flex w-full flex-col items-stretch gap-1">
                    <TabsTrigger value="" className="flex w-full justify-start">
                      All
                    </TabsTrigger>
                    <TabsTrigger
                      value="OPEN"
                      className="flex w-full justify-start"
                    >
                      Open
                    </TabsTrigger>
                    <TabsTrigger
                      value="CLOSED"
                      className="flex w-full justify-start"
                    >
                      Closed
                    </TabsTrigger>
                    <TabsTrigger
                      value="ARCHIVED"
                      className="flex w-full justify-start"
                    >
                      Archived
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </Card>

              <Card className="space-y-3 p-4">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Filters
                </p>
                <Select
                  value={readFilter}
                  onChange={(e) =>
                    setReadFilter(e.target.value as 'true' | 'false' | '')
                  }
                  className="w-full"
                >
                  <option value="">All messages</option>
                  <option value="false">Unread only</option>
                  <option value="true">Read only</option>
                </Select>
                <SearchInput
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search lead, subject..."
                  aria-label="Search conversations"
                  className="w-full"
                />
              </Card>
            </aside>

            <section className="lg:col-span-4">
              <Card className="p-2">
                <div className="flex flex-col gap-1">
                  {conversations.map((conv) => {
                    const leadName =
                      [conv.lead.firstName, conv.lead.lastName]
                        .filter(Boolean)
                        .join(' ') || conv.lead.email;
                    const initials = leadName.slice(0, 2).toUpperCase();
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() =>
                          void handleSelectConversation(conv.id, conv.isRead)
                        }
                        className={cn(
                          'flex w-full items-start gap-3 rounded-xl p-3 text-left transition-colors hover:bg-accent-soft/50',
                          !conv.isRead && 'bg-accent-soft/40',
                          activeConversationId === conv.id &&
                            'bg-accent-soft/60 ring-1 ring-accent/20 ring-inset',
                        )}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                          {initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5">
                              {!conv.isRead && (
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full bg-accent"
                                  aria-label="Unread"
                                />
                              )}
                              <span
                                className={cn(
                                  'truncate text-sm text-foreground',
                                  conv.isRead ? 'font-medium' : 'font-semibold',
                                )}
                              >
                                {leadName}
                              </span>
                            </div>
                            <Badge
                              variant={
                                conv.status === 'OPEN'
                                  ? 'info'
                                  : conv.status === 'CLOSED'
                                    ? 'success'
                                    : 'default'
                              }
                            >
                              {conv.status}
                            </Badge>
                          </div>
                          <p className="mt-0.5 truncate text-xs font-medium text-foreground">
                            {conv.subject ?? '(no subject)'}
                          </p>
                          <p className="mt-1 truncate text-xs text-muted-foreground">
                            {conv.lastMessagePreview ?? conv.lead.email}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Card>
            </section>

            <section className="space-y-4 lg:col-span-5">
              {detail && (
                <>
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <CardTitle>
                            {detail.subject ?? 'Conversation'}
                          </CardTitle>
                          <CardDescription>
                            Via {detail.emailAccountAddress} (
                            {detail.emailAccountProvider})
                          </CardDescription>
                        </div>
                        {canEdit && (
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                void updateConversation.mutateAsync({
                                  conversationId: detail.id,
                                  input: { isRead: !detail.isRead },
                                })
                              }
                            >
                              <MailOpen className="h-3.5 w-3.5" />
                              Mark {detail.isRead ? 'unread' : 'read'}
                            </Button>
                            <Select
                              value={detail.status}
                              onChange={(e) =>
                                void updateConversation.mutateAsync({
                                  conversationId: detail.id,
                                  input: {
                                    status: e.target.value as ConversationStatus,
                                  },
                                })
                              }
                              className="w-32"
                            >
                              <option value="OPEN">Open</option>
                              <option value="CLOSED">Closed</option>
                              <option value="ARCHIVED">Archived</option>
                            </Select>
                          </div>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {detail.messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={cn(
                            'rounded-xl border p-4 text-sm',
                            msg.direction === 'INBOUND'
                              ? 'border-accent/20 bg-tint-blue/50'
                              : 'border-border bg-surface-muted',
                          )}
                        >
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {msg.fromAddress} → {msg.toAddress}
                            </span>
                            <div className="flex items-center gap-2">
                              <Badge>{msg.direction}</Badge>
                              <span>
                                {new Date(
                                  msg.sentAt ?? msg.createdAt,
                                ).toLocaleString()}
                              </span>
                            </div>
                          </div>
                          <p className="whitespace-pre-wrap text-foreground">
                            {msg.textBody ?? '(empty message)'}
                          </p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  {/* Lead Context Card */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <User className="h-4 w-4 text-muted-foreground" />
                        Lead Context
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-3 text-xs sm:grid-cols-2">
                      <div>
                        <span className="text-muted-foreground">Name: </span>
                        <span className="font-medium">
                          {[detail.lead.firstName, detail.lead.lastName]
                            .filter(Boolean)
                            .join(' ') || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Email: </span>
                        <span className="font-medium">{detail.lead.email}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Company: </span>
                        <span className="font-medium">
                          {detail.lead.companyName ?? '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Title: </span>
                        <span className="font-medium">
                          {detail.lead.jobTitle ?? '—'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <span className="text-muted-foreground">Lead Status:</span>
                        <Badge variant="success">{detail.lead.status}</Badge>
                        {detail.lead.tags.map((tag) => (
                          <Badge key={tag}>{tag}</Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
