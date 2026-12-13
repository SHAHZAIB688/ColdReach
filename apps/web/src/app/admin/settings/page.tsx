'use client';

import { Save, Settings as SettingsIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PlanId, UpdateAdminPlatformSettingsRequest } from '@coldreach/shared';

import { PageHeader } from '@/components/page-header';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  Select,
  TableSkeleton,
  useToast,
} from '@/components/ui';
import { AdminErrorBanner, ConfirmDialog } from '@/features/admin/admin-ui';
import { useAdminSettings, useUpdateAdminSettings } from '@/features/admin/use-admin';
import { formatDateTime, planLabel } from '@/features/admin/admin-utils';

const PLAN_OPTIONS: PlanId[] = ['free', 'starter', 'pro', 'business'];

interface Draft {
  registrationEnabled: boolean;
  emailVerificationRequired: boolean;
  maintenanceMode: boolean;
  defaultPlanId: PlanId;
  maxWorkspacesPerUser: number;
  supportEmail: string;
}

export default function AdminSettingsPage() {
  const toast = useToast();
  const { data, isLoading, isError, error } = useAdminSettings();
  const updateSettings = useUpdateAdminSettings();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setDraft({
      registrationEnabled: data.registrationEnabled,
      emailVerificationRequired: data.emailVerificationRequired,
      maintenanceMode: data.maintenanceMode,
      defaultPlanId: data.defaultPlanId,
      maxWorkspacesPerUser: data.maxWorkspacesPerUser,
      supportEmail: data.supportEmail,
    });
  }, [data]);

  const dirty =
    draft !== null &&
    data !== undefined &&
    (draft.registrationEnabled !== data.registrationEnabled ||
      draft.emailVerificationRequired !== data.emailVerificationRequired ||
      draft.maintenanceMode !== data.maintenanceMode ||
      draft.defaultPlanId !== data.defaultPlanId ||
      draft.maxWorkspacesPerUser !== data.maxWorkspacesPerUser ||
      draft.supportEmail !== data.supportEmail);

  const requestSave = () => {
    if (!draft) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.supportEmail)) {
      setValidationError('Enter a valid support email address.');
      return;
    }
    if (!Number.isFinite(draft.maxWorkspacesPerUser) || draft.maxWorkspacesPerUser < 1) {
      setValidationError('Maximum workspaces per user must be at least 1.');
      return;
    }
    setValidationError(null);
    setConfirmOpen(true);
  };

  const submit = () => {
    if (!draft) return;
    const payload: UpdateAdminPlatformSettingsRequest = { ...draft };
    updateSettings.mutate(payload, {
      onSuccess: () => {
        toast('Platform settings updated.', 'success');
        setConfirmOpen(false);
      },
      onError: (mutationError) => {
        toast(
          mutationError instanceof Error ? mutationError.message : 'Unable to save settings.',
          'danger',
        );
      },
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        icon={<SettingsIcon className="h-5 w-5" />}
        title="Platform Settings"
        description="Global controls that affect every workspace. Changes are validated server-side and recorded in the audit log."
        actions={
          <Button onClick={requestSave} disabled={!dirty || updateSettings.isPending}>
            <Save className="h-4 w-4" />
            Save changes
          </Button>
        }
      />

      {isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load platform settings." />
      ) : isLoading || !draft ? (
        <TableSkeleton rows={5} />
      ) : (
        <>
          {validationError && (
            <div className="rounded-2xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
              {validationError}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Access controls</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Registration, verification, and maintenance behaviour for the whole platform.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  label="New account registration"
                  hint="When disabled, the public sign-up endpoint rejects new registrations."
                >
                  <Select
                    value={draft.registrationEnabled ? 'enabled' : 'disabled'}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        registrationEnabled: event.target.value === 'enabled',
                      })
                    }
                    aria-label="New account registration"
                  >
                    <option value="enabled">Enabled</option>
                    <option value="disabled">Disabled</option>
                  </Select>
                </FormField>

                <FormField
                  label="Email verification required"
                  hint="Recorded platform policy flag for new accounts."
                >
                  <Select
                    value={draft.emailVerificationRequired ? 'required' : 'optional'}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        emailVerificationRequired: event.target.value === 'required',
                      })
                    }
                    aria-label="Email verification required"
                  >
                    <option value="required">Required</option>
                    <option value="optional">Optional</option>
                  </Select>
                </FormField>

                <FormField
                  label="Maintenance mode"
                  hint="When enabled, only platform administrators can sign in."
                >
                  <Select
                    value={draft.maintenanceMode ? 'enabled' : 'disabled'}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        maintenanceMode: event.target.value === 'enabled',
                      })
                    }
                    aria-label="Maintenance mode"
                  >
                    <option value="disabled">Disabled</option>
                    <option value="enabled">Enabled</option>
                  </Select>
                </FormField>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Workspace defaults</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Defaults applied to workspaces and account limits.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  label="Default plan"
                  hint="Plan assigned to newly created workspaces."
                >
                  <Select
                    value={draft.defaultPlanId}
                    onChange={(event) =>
                      setDraft({ ...draft, defaultPlanId: event.target.value as PlanId })
                    }
                    aria-label="Default plan"
                  >
                    {PLAN_OPTIONS.map((planId) => (
                      <option key={planId} value={planId}>
                        {planLabel(planId)}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField
                  label="Maximum workspaces per user"
                  hint="Upper bound on workspaces a single user may create."
                >
                  <Input
                    type="number"
                    min={1}
                    value={draft.maxWorkspacesPerUser}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        maxWorkspacesPerUser: Number(event.target.value),
                      })
                    }
                    aria-label="Maximum workspaces per user"
                  />
                </FormField>

                <FormField label="Support email" hint="Shown to users across the application.">
                  <Input
                    type="email"
                    value={draft.supportEmail}
                    onChange={(event) =>
                      setDraft({ ...draft, supportEmail: event.target.value })
                    }
                    aria-label="Support email"
                  />
                </FormField>
              </CardContent>
            </Card>
          </div>

          <Card className="p-4">
            <p className="text-xs text-muted-foreground">
              Last updated:{' '}
              <span className="font-medium text-foreground">
                {formatDateTime(data?.updatedAt ?? null)}
              </span>
              {data?.updatedByEmail && (
                <>
                  {' '}
                  by <span className="font-medium text-foreground">{data.updatedByEmail}</span>
                </>
              )}
            </p>
          </Card>
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Apply platform settings"
        description="These changes take effect immediately for all users and workspaces. The change set is recorded in the administrative audit log."
        confirmLabel="Apply changes"
        tone="primary"
        pending={updateSettings.isPending}
        onConfirm={submit}
      />
    </div>
  );
}
