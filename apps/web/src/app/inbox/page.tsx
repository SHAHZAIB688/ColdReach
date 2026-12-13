'use client';

import {
  Inbox as InboxIcon,
  MailOpen,
  RefreshCw,
  Search,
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
  Input,
  Select,
  TableSkeleton,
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
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
            {syncNotice}
          </div>
        )}
        {syncError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {syncError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as ConversationStatus | '')}
            defaultValue=""
          >
            <TabsList>
              <TabsTrigger value="">All</TabsTrigger>
              <TabsTrigger value="OPEN">Open</TabsTrigger>
              <TabsTrigger value="CLOSED">Closed</TabsTrigger>
              <TabsTrigger value="ARCHIVED">Archived</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={readFilter}
              onChange={(e) =>
                setReadFilter(e.target.value as 'true' | 'false' | '')
              }
              className="w-36"
            >
              <option value="">All messages</option>
              <option value="false">Unread only</option>
              <option value="true">Read only</option>
            </Select>
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lead, subject..."
                className="pl-9"
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton rows={5} />
        ) : isError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-400">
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
            <Card className="p-2 lg:col-span-4">
              <div className="divide-y divide-border">
                {conversations.map((conv) => {
                  const leadName =
                    [conv.lead.firstName, conv.lead.lastName]
                      .filter(Boolean)
                      .join(' ') || conv.lead.email;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() =>
                        void handleSelectConversation(conv.id, conv.isRead)
                      }
                      className={cn(
                        'w-full rounded-lg p-3 text-left transition-colors hover:bg-muted',
                        activeConversationId === conv.id && 'bg-muted',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {!conv.isRead && (
                            <span
                              className="h-2 w-2 shrink-0 rounded-full bg-blue-600"
                              aria-label="Unread"
                            />
                          )}
                          <span className="truncate text-sm font-medium text-foreground">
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
                    </button>
                  );
                })}
              </div>
            </Card>

            <div className="space-y-4 lg:col-span-8">
              {detail && (
                <>
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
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
                              ? 'border-blue-500/30 bg-blue-500/5'
                              : 'border-border bg-muted/30',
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
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
