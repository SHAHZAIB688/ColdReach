'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Clock,
  Cloud,
  Mail,
  PlugZap,
  RefreshCw,
  Server,
  Trash2,
  TriangleAlert,
  Unplug,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type {
  EmailAccountStatus,
  EmailProvider,
  SmtpTlsMode,
} from '@coldreach/shared';
import { z } from 'zod';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  FormField,
  Input,
  Select,
  Skeleton,
} from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';
import {
  useConnectSmtp,
  useDeleteEmailAccount,
  useDisconnectEmailAccount,
  useEmailAccounts,
  useStartOAuth,
  useTestEmailAccount,
} from '@/features/email-accounts/use-email-accounts';
import { ApiError } from '@/lib/api-client';

const smtpFormSchema = z.object({
  emailAddress: z.string().trim().email('Please provide a valid sender email.'),
  displayName: z.string().trim().max(120).optional(),
  host: z.string().trim().min(1, 'SMTP host is required.'),
  port: z.number().int().min(1).max(65535),
  username: z.string().trim().min(1, 'SMTP username is required.'),
  password: z.string().min(1, 'Password or app password is required.'),
  tlsMode: z.enum(['STARTTLS', 'TLS', 'NONE']),
});

type SmtpFormValues = z.infer<typeof smtpFormSchema>;

const statusVariant: Record<
  EmailAccountStatus,
  'success' | 'warning' | 'default' | 'danger'
> = {
  ACTIVE: 'success',
  PENDING: 'warning',
  DISCONNECTED: 'default',
  ERROR: 'danger',
};

const providerMeta: Record<
  EmailProvider,
  { icon: typeof Mail; pod: string }
> = {
  GMAIL: { icon: Mail, pod: 'bg-tint-blue text-accent' },
  MICROSOFT: { icon: Cloud, pod: 'bg-tint-cyan text-accent-cyan' },
  SMTP: { icon: Server, pod: 'bg-tint-lavender text-accent-violet' },
};

export default function EmailAccountsPage() {
  const { data: session } = useSession();
  const activeWorkspace = session?.workspaces.find(
    (w) => w.id === session.activeWorkspaceId,
  );
  const workspaceId = activeWorkspace?.id ?? null;
  const canEdit =
    activeWorkspace?.role === 'OWNER' ||
    activeWorkspace?.role === 'ADMIN' ||
    activeWorkspace?.role === 'MEMBER';

  const { data: accounts = [], isLoading, isError, error } = useEmailAccounts(
    workspaceId,
  );
  const startOAuth = useStartOAuth(workspaceId);
  const connectSmtp = useConnectSmtp(workspaceId);
  const testAccount = useTestEmailAccount(workspaceId);
  const disconnectAccount = useDisconnectEmailAccount(workspaceId);
  const deleteAccount = useDeleteEmailAccount(workspaceId);

  const [smtpOpen, setSmtpOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [smtpError, setSmtpError] = useState<string | null>(null);

  const smtpForm = useForm<SmtpFormValues>({
    resolver: zodResolver(smtpFormSchema),
    defaultValues: {
      emailAddress: '',
      displayName: '',
      host: '',
      port: 587,
      username: '',
      password: '',
      tlsMode: 'STARTTLS',
    },
  });

  const handleOAuthConnect = async (provider: 'GMAIL' | 'MICROSOFT') => {
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await startOAuth.mutateAsync(provider);
      window.location.href = res.authorizationUrl;
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : `Unable to start ${provider} OAuth flow.`,
      );
    }
  };

  const handleSmtpSubmit = async (values: SmtpFormValues) => {
    setSmtpError(null);
    try {
      await connectSmtp.mutateAsync({
        emailAddress: values.emailAddress,
        displayName: values.displayName || null,
        host: values.host,
        port: values.port,
        username: values.username,
        password: values.password,
        tlsMode: values.tlsMode as SmtpTlsMode,
      });
      smtpForm.reset();
      setSmtpOpen(false);
      setActionMessage(`Connected ${values.emailAddress} via SMTP.`);
    } catch (err) {
      setSmtpError(
        err instanceof ApiError
          ? err.message
          : 'SMTP connectivity check failed.',
      );
    }
  };

  const handleTest = async (accountId: string) => {
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await testAccount.mutateAsync(accountId);
      if (res.connected) {
        setActionMessage(
          `Connection verified for ${res.account.emailAddress}${
            res.quotaHint ? ` (${res.quotaHint})` : ''
          }.`,
        );
      } else {
        setActionError(
          `Connection failed for ${res.account.emailAddress}: ${
            res.errorMessage ?? res.errorCode ?? 'Unknown error'
          }`,
        );
      }
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Connection test failed.',
      );
    }
  };

  const handleDisconnect = async (accountId: string) => {
    setActionError(null);
    setActionMessage(null);
    try {
      const updated = await disconnectAccount.mutateAsync(accountId);
      setActionMessage(
        `Disconnected ${updated.emailAddress} and cleared stored credentials.`,
      );
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Unable to disconnect account.',
      );
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Outreach"
          icon={<Mail className="h-5 w-5" />}
          title="Email Accounts"
          description="Connect Gmail, Microsoft Outlook, or custom SMTP servers with encrypted credential storage."
        />

        {canEdit && (
          <Card>
            <CardHeader>
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <PlugZap className="h-4 w-4" />
                </span>
                <div className="min-w-0 space-y-1">
                  <CardTitle>Connect a sending account</CardTitle>
                  <CardDescription>
                    Credentials are encrypted at rest with AES-256-GCM and never
                    exposed to client code.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => void handleOAuthConnect('GMAIL')}
                disabled={!workspaceId || startOAuth.isPending}
              >
                <Mail className="h-4 w-4" />
                Connect Gmail
              </Button>
              <Button
                variant="secondary"
                onClick={() => void handleOAuthConnect('MICROSOFT')}
                disabled={!workspaceId || startOAuth.isPending}
              >
                <PlugZap className="h-4 w-4" />
                Connect Outlook
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setSmtpError(null);
                  setSmtpOpen(true);
                }}
                disabled={!workspaceId}
              >
                <Server className="h-4 w-4" />
                Configure SMTP
              </Button>
            </div>
          </Card>
        )}

        {actionMessage && (
          <div className="flex items-center gap-2.5 rounded-xl border border-success/25 bg-success/10 px-4 py-3 text-sm text-success">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{actionMessage}</span>
          </div>
        )}

        {actionError && (
          <div className="flex items-center gap-2.5 rounded-xl border border-danger/25 bg-danger/10 px-4 py-3 text-sm text-danger">
            <TriangleAlert className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <Card key={idx} className="space-y-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="h-8 w-full rounded-xl" />
                <Skeleton className="h-3 w-32" />
              </Card>
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-danger/25 bg-danger/10 p-6 text-sm text-danger">
            {error instanceof ApiError
              ? error.message
              : 'Unable to load email accounts.'}
          </div>
        ) : accounts.length === 0 ? (
          <EmptyState
            icon={<Mail className="h-5 w-5" />}
            title="No email accounts connected"
            description="Connect Gmail, Microsoft Outlook, or an SMTP server to prepare your workspace for outreach."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {accounts.map((acc) => {
              const meta = providerMeta[acc.provider];
              const ProviderIcon = meta.icon;
              return (
                <Card
                  key={acc.id}
                  className="flex h-full flex-col transition duration-200 hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-pop"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.pod}`}
                      >
                        <ProviderIcon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <p className="truncate font-medium text-foreground">
                          {acc.emailAddress}
                        </p>
                        {acc.displayName && (
                          <p className="truncate text-xs text-muted-foreground">
                            {acc.displayName}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge variant={statusVariant[acc.status]}>
                      {acc.status}
                    </Badge>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Badge>{acc.provider}</Badge>
                  </div>

                  {acc.lastErrorMessage && (
                    <p className="mt-3 text-xs text-danger">
                      {acc.lastErrorCode ? `${acc.lastErrorCode}: ` : ''}
                      {acc.lastErrorMessage}
                    </p>
                  )}

                  <div className="mt-4 flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      Last checked:{' '}
                      {acc.lastCheckedAt
                        ? new Date(acc.lastCheckedAt).toLocaleString()
                        : 'Never'}
                    </span>
                  </div>

                  {canEdit && (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {acc.status !== 'DISCONNECTED' && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleTest(acc.id)}
                            disabled={testAccount.isPending}
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Test
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleDisconnect(acc.id)}
                            disabled={disconnectAccount.isPending}
                          >
                            <Unplug className="h-3.5 w-3.5" />
                            Disconnect
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${acc.emailAddress}`}
                        onClick={() => void deleteAccount.mutateAsync(acc.id)}
                        disabled={deleteAccount.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        <Dialog
          open={smtpOpen}
          onClose={() => setSmtpOpen(false)}
          title="Configure SMTP Account"
          description="Connectivity is verified against your SMTP server before credentials are saved."
          className="sm:max-w-xl"
        >
          <form
            onSubmit={smtpForm.handleSubmit(handleSmtpSubmit)}
            className="space-y-6"
          >
            {smtpError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{smtpError}</span>
              </div>
            )}

            <section className="space-y-3">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Sender
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Sender email *"
                  htmlFor="smtp-email"
                  error={smtpForm.formState.errors.emailAddress?.message}
                >
                  <Input
                    id="smtp-email"
                    type="email"
                    placeholder="alex@company.com"
                    {...smtpForm.register('emailAddress')}
                  />
                </FormField>

                <FormField label="Display name" htmlFor="smtp-name">
                  <Input
                    id="smtp-name"
                    placeholder="Alex Rivera"
                    {...smtpForm.register('displayName')}
                  />
                </FormField>
              </div>
            </section>

            <section className="space-y-3">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Server
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="SMTP host *"
                  htmlFor="smtp-host"
                  error={smtpForm.formState.errors.host?.message}
                  hint="Your provider's outgoing mail server."
                >
                  <Input
                    id="smtp-host"
                    placeholder="smtp.example.com"
                    {...smtpForm.register('host')}
                  />
                </FormField>

                <FormField
                  label="Port *"
                  htmlFor="smtp-port"
                  error={smtpForm.formState.errors.port?.message}
                  hint="587 for STARTTLS, 465 for implicit TLS."
                >
                  <Input
                    id="smtp-port"
                    type="number"
                    {...smtpForm.register('port', { valueAsNumber: true })}
                  />
                </FormField>

                <FormField label="TLS Mode" htmlFor="smtp-tls">
                  <Select id="smtp-tls" {...smtpForm.register('tlsMode')}>
                    <option value="STARTTLS">STARTTLS (Port 587)</option>
                    <option value="TLS">Implicit TLS (Port 465)</option>
                    <option value="NONE">None (Unencrypted)</option>
                  </Select>
                </FormField>
              </div>
            </section>

            <section className="space-y-3">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Authentication
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Username *"
                  htmlFor="smtp-user"
                  error={smtpForm.formState.errors.username?.message}
                >
                  <Input
                    id="smtp-user"
                    placeholder="alex@company.com"
                    {...smtpForm.register('username')}
                  />
                </FormField>

                <FormField
                  label="Password / App Password *"
                  htmlFor="smtp-pass"
                  error={smtpForm.formState.errors.password?.message}
                  hint="Stored encrypted; never shown again."
                >
                  <Input
                    id="smtp-pass"
                    type="password"
                    placeholder="••••••••••••"
                    {...smtpForm.register('password')}
                  />
                </FormField>
              </div>
            </section>

            <div className="sticky bottom-0 -mx-6 -mb-6 flex justify-end gap-2 border-t border-border bg-surface px-6 py-4">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setSmtpOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={smtpForm.formState.isSubmitting}>
                {smtpForm.formState.isSubmitting
                  ? 'Verifying & saving...'
                  : 'Test & connect'}
              </Button>
            </div>
          </form>
        </Dialog>
      </div>
    </AppShell>
  );
}
