'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Mail,
  PlugZap,
  RefreshCw,
  Server,
  Trash2,
  Unplug,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { EmailAccountStatus, SmtpTlsMode } from '@coldreach/shared';
import { z } from 'zod';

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
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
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
          title="Email Accounts"
          description="Connect Gmail, Microsoft Outlook, or custom SMTP servers with encrypted credential storage."
        />

        {canEdit && (
          <Card>
            <CardHeader>
              <CardTitle>Connect a sending account</CardTitle>
              <CardDescription>
                Credentials are encrypted at rest with AES-256-GCM and never
                exposed to client code.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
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
            </CardContent>
          </Card>
        )}

        {actionMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{actionMessage}</span>
          </div>
        )}

        {actionError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
            {actionError}
          </div>
        )}

        {isLoading ? (
          <TableSkeleton rows={4} />
        ) : isError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-400">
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
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Checked</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((acc) => (
                <TableRow key={acc.id}>
                  <TableCell>
                    <p className="font-medium text-foreground">
                      {acc.emailAddress}
                    </p>
                    {acc.displayName && (
                      <p className="text-xs text-muted-foreground">
                        {acc.displayName}
                      </p>
                    )}
                    {acc.lastErrorMessage && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {acc.lastErrorCode ? `${acc.lastErrorCode}: ` : ''}
                        {acc.lastErrorMessage}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge>{acc.provider}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[acc.status]}>
                      {acc.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {acc.lastCheckedAt
                      ? new Date(acc.lastCheckedAt).toLocaleString()
                      : 'Never'}
                  </TableCell>
                  <TableCell className="text-right">
                    {canEdit && (
                      <div className="inline-flex items-center gap-2">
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
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <Dialog
          open={smtpOpen}
          onClose={() => setSmtpOpen(false)}
          title="Configure SMTP Account"
          description="Connectivity is verified against your SMTP server before credentials are saved."
        >
          <form
            onSubmit={smtpForm.handleSubmit(handleSmtpSubmit)}
            className="space-y-4"
          >
            {smtpError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
                {smtpError}
              </div>
            )}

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

              <FormField
                label="SMTP host *"
                htmlFor="smtp-host"
                error={smtpForm.formState.errors.host?.message}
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
              >
                <Input
                  id="smtp-port"
                  type="number"
                  {...smtpForm.register('port', { valueAsNumber: true })}
                />
              </FormField>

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

              <FormField label="TLS Mode" htmlFor="smtp-tls">
                <Select id="smtp-tls" {...smtpForm.register('tlsMode')}>
                  <option value="STARTTLS">STARTTLS (Port 587)</option>
                  <option value="TLS">Implicit TLS (Port 465)</option>
                  <option value="NONE">None (Unencrypted)</option>
                </Select>
              </FormField>
            </div>

            <FormField
              label="Password / App Password *"
              htmlFor="smtp-pass"
              error={smtpForm.formState.errors.password?.message}
            >
              <Input
                id="smtp-pass"
                type="password"
                placeholder="••••••••••••"
                {...smtpForm.register('password')}
              />
            </FormField>

            <div className="flex justify-end gap-2 pt-2">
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
