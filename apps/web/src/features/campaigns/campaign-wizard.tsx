'use client';

import { Clock, Plus, Trash2 } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import type {
  CampaignDetailItem,
  UpsertSequenceStepInput,
} from '@coldreach/shared';

import {
  Badge,
  Button,
  Dialog,
  FormField,
  Input,
  Select,
} from '@/components/ui';
import { useEmailAccounts } from '@/features/email-accounts/use-email-accounts';
import { useLeadLists } from '@/features/leads/use-leads';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { EmailEditor } from './email-editor';
import {
  useCreateCampaign,
  useLaunchCampaign,
  useUpdateCampaign,
} from './use-campaigns';

const WIZARD_STEPS = [
  '1. Details',
  '2. Leads',
  '3. Account',
  '4. Sequence',
  '5. Schedule',
  '6. Review',
  '7. Launch',
];

const WEEKDAYS = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
  { day: 7, label: 'Sun' },
];

export function CampaignWizard({
  open,
  onClose,
  workspaceId,
  initialCampaign,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string | null;
  initialCampaign: CampaignDetailItem | null;
}) {
  const { data: lists = [] } = useLeadLists(workspaceId);
  const { data: accounts = [] } = useEmailAccounts(workspaceId);
  const createCampaign = useCreateCampaign(workspaceId);
  const updateCampaign = useUpdateCampaign(workspaceId);
  const launchCampaign = useLaunchCampaign(workspaceId);

  const [stepIdx, setStepIdx] = useState(0);
  const [name, setName] = useState('');
  const [leadListId, setLeadListId] = useState('');
  const [emailAccountId, setEmailAccountId] = useState('');
  const [steps, setSteps] = useState<UpsertSequenceStepInput[]>([
    {
      position: 1,
      delayDays: 0,
      subject: 'Quick question about {{company}}',
      bodyText: 'Hi {{firstName}},\n\nWould love to connect about {{company}}.',
      bodyHtml: '<p>Hi {{firstName}},</p><p>Would love to connect about {{company}}.</p>',
      enabled: true,
    },
  ]);
  const [activeSeqIdx, setActiveSeqIdx] = useState(0);
  const [sendingWindowStart, setSendingWindowStart] = useState(8);
  const [sendingWindowEnd, setSendingWindowEnd] = useState(18);
  const [sendingTimezone, setSendingTimezone] = useState('UTC');
  const [sendingDays, setSendingDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [dailyLimit, setDailyLimit] = useState(50);
  const [scheduledAtLocal, setScheduledAtLocal] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [launchSummary, setLaunchSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
    setError(null);
    setLaunchSummary(null);
    setActiveSeqIdx(0);

    if (initialCampaign) {
      setName(initialCampaign.name);
      setLeadListId(initialCampaign.leadListId ?? '');
      setEmailAccountId(initialCampaign.emailAccountId ?? '');
      setSendingWindowStart(initialCampaign.sendingWindowStart);
      setSendingWindowEnd(initialCampaign.sendingWindowEnd);
      setSendingTimezone(initialCampaign.sendingTimezone);
      setSendingDays(initialCampaign.sendingDays);
      setDailyLimit(initialCampaign.dailyLimit);
      setScheduledAtLocal(
        initialCampaign.scheduledAt
          ? initialCampaign.scheduledAt.slice(0, 16)
          : '',
      );
      setSteps(
        initialCampaign.steps.length > 0
          ? initialCampaign.steps.map((s) => ({
              id: s.id,
              position: s.position,
              delayDays: s.delayDays,
              subject: s.subject,
              bodyText: s.bodyText,
              bodyHtml: s.bodyHtml,
              enabled: s.enabled,
            }))
          : [
              {
                position: 1,
                delayDays: 0,
                subject: '',
                bodyText: '',
                bodyHtml: '',
                enabled: true,
              },
            ],
      );
    } else {
      setName('');
      setLeadListId('');
      setEmailAccountId('');
      setSendingWindowStart(8);
      setSendingWindowEnd(18);
      setSendingTimezone('UTC');
      setSendingDays([1, 2, 3, 4, 5]);
      setDailyLimit(50);
      setScheduledAtLocal('');
      setSteps([
        {
          position: 1,
          delayDays: 0,
          subject: 'Quick question about {{company}}',
          bodyText: 'Hi {{firstName}},\n\nWould love to connect about {{company}}.',
          bodyHtml: '<p>Hi {{firstName}},</p><p>Would love to connect about {{company}}.</p>',
          enabled: true,
        },
      ]);
    }
  }, [open, initialCampaign]);

  const activeAccounts = accounts.filter((a) => a.status === 'ACTIVE');

  const addSequenceStep = () => {
    const nextPos = steps.length + 1;
    setSteps((prev) => [
      ...prev,
      {
        position: nextPos,
        delayDays: 3,
        subject: 'Re: Quick question about {{company}}',
        bodyText: 'Hi {{firstName}},\n\nJust following up on my previous note.',
        bodyHtml: '<p>Hi {{firstName}},</p><p>Just following up on my previous note.</p>',
        enabled: true,
      },
    ]);
    setActiveSeqIdx(steps.length);
  };

  const removeSequenceStep = (idx: number) => {
    if (steps.length <= 1) return;
    const next = steps
      .filter((_, i) => i !== idx)
      .map((s, i) => ({ ...s, position: i + 1 }));
    setSteps(next);
    setActiveSeqIdx(Math.max(0, idx - 1));
  };

  const toggleDay = (day: number) => {
    setSendingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort(),
    );
  };

  const saveCampaign = async (): Promise<CampaignDetailItem> => {
    const payload = {
      name: name.trim(),
      leadListId: leadListId || null,
      emailAccountId: emailAccountId || null,
      sendingWindowStart,
      sendingWindowEnd,
      sendingTimezone,
      sendingDays,
      dailyLimit,
      scheduledAt: scheduledAtLocal
        ? new Date(scheduledAtLocal).toISOString()
        : null,
      steps: steps.map((s, idx) => ({
        ...s,
        position: idx + 1,
      })),
    };

    if (initialCampaign) {
      return updateCampaign.mutateAsync({
        campaignId: initialCampaign.id,
        input: payload,
      });
    }
    return createCampaign.mutateAsync(payload);
  };

  const handleSaveDraft = async () => {
    setError(null);
    try {
      await saveCampaign();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to save campaign.',
      );
    }
  };

  const handleLaunch = async () => {
    setError(null);
    try {
      const saved = await saveCampaign();
      const result = await launchCampaign.mutateAsync(saved.id);
      setLaunchSummary(
        `Campaign launched! Enrolled ${result.enrolledLeads} leads, queued ${result.queuedJobs} jobs (${result.skippedSuppressedOrInvalid} skipped).`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to launch campaign.',
      );
    }
  };

  const currentSeqStep = steps[activeSeqIdx] ?? steps[0]!;
  const selectedList = lists.find((l) => l.id === leadListId);
  const selectedAccount = accounts.find((a) => a.id === emailAccountId);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initialCampaign ? `Edit: ${initialCampaign.name}` : 'Create Campaign'}
      description="Configure audience, sending inbox, multi-step sequence, and schedule."
      className="flex max-h-[92vh] max-w-4xl flex-col overflow-hidden"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5">
        {/* 7-Step Progress Bar */}
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto pb-1">
          {WIZARD_STEPS.map((label, idx) => {
            const isActive = stepIdx === idx;
            const isComplete = idx < stepIdx;
            return (
              <Fragment key={label}>
                {idx > 0 && (
                  <span
                    className={cn(
                      'h-px w-5 shrink-0 rounded-full',
                      isActive || isComplete ? 'bg-accent/40' : 'bg-border',
                    )}
                  />
                )}
                <button
                  key={label}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  aria-current={isActive ? 'step' : undefined}
                  className={cn(
                    'flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    isActive
                      ? 'grad-primary border-transparent text-accent-foreground shadow-[0_8px_18px_-12px_rgb(79_70_229_/_0.9)]'
                      : isComplete
                        ? 'border-accent/20 bg-accent-soft text-accent'
                        : 'border-border bg-surface text-muted-foreground hover:border-accent/30 hover:text-foreground',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold',
                      isActive
                        ? 'bg-white/25 text-white'
                        : isComplete
                          ? 'bg-accent text-accent-foreground'
                          : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {idx + 1}
                  </span>
                  {label.replace(/^\d+\.\s*/, '')}
                </button>
              </Fragment>
            );
          })}
        </div>

        {error && (
          <div className="shrink-0 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
          {stepIdx === 0 && (
            <div className="rounded-2xl border border-border bg-surface-muted/40 p-5">
              <FormField label="Campaign name *" htmlFor="wiz-name">
                <Input
                  id="wiz-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Q1 SaaS Founders Outreach"
                />
              </FormField>
            </div>
          )}

          {stepIdx === 1 && (
            <FormField label="Select lead list">
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setLeadListId('')}
                  className="flex w-full items-center gap-3 rounded-xl border border-dashed border-border bg-surface px-4 py-3 text-left text-sm text-muted-foreground transition-colors hover:border-accent/30 hover:text-foreground"
                >
                  Choose a lead list...
                </button>
                {lists.map((l) => {
                  const selected = leadListId === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setLeadListId(l.id)}
                      aria-pressed={selected}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
                        selected
                          ? 'border-accent bg-accent-soft/50'
                          : 'border-border bg-surface hover:border-accent/30 hover:bg-muted/50',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                          selected
                            ? 'border-accent bg-accent'
                            : 'border-border bg-surface',
                        )}
                      >
                        {selected && (
                          <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        )}
                      </span>
                      <span
                        className={cn(
                          'text-sm font-medium',
                          selected ? 'text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        {l.name} ({l.leadCount} leads)
                      </span>
                    </button>
                  );
                })}
              </div>
            </FormField>
          )}

          {stepIdx === 2 && (
            <FormField label="Select active sending account">
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setEmailAccountId('')}
                  className="flex w-full items-center gap-3 rounded-xl border border-dashed border-border bg-surface px-4 py-3 text-left text-sm text-muted-foreground transition-colors hover:border-accent/30 hover:text-foreground"
                >
                  Choose a sending account...
                </button>
                {activeAccounts.map((acc) => {
                  const selected = emailAccountId === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setEmailAccountId(acc.id)}
                      aria-pressed={selected}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
                        selected
                          ? 'border-accent bg-accent-soft/50'
                          : 'border-border bg-surface hover:border-accent/30 hover:bg-muted/50',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                          selected
                            ? 'border-accent bg-accent'
                            : 'border-border bg-surface',
                        )}
                      >
                        {selected && (
                          <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        )}
                      </span>
                      <span
                        className={cn(
                          'text-sm font-medium',
                          selected ? 'text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        {acc.emailAddress} ({acc.provider})
                      </span>
                    </button>
                  );
                })}
              </div>
            </FormField>
          )}

          {stepIdx === 3 && (
            <div className="grid gap-4 lg:grid-cols-4">
              <div className="space-y-2 lg:col-span-1">
                {steps.map((s, idx) => (
                  <div
                    key={idx}
                    onClick={() => setActiveSeqIdx(idx)}
                    className={cn(
                      'cursor-pointer rounded-xl border p-3 text-xs transition-colors',
                      activeSeqIdx === idx
                        ? 'border-accent bg-accent-soft/50'
                        : 'border-border bg-surface hover:bg-muted/50',
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
                          activeSeqIdx === idx
                            ? 'bg-accent text-accent-foreground'
                            : 'bg-accent-soft text-accent',
                        )}
                      >
                        Step {idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <Badge variant={s.enabled ? 'success' : 'default'}>
                          {s.enabled ? 'On' : 'Off'}
                        </Badge>
                        {steps.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSequenceStep(idx);
                            }}
                            aria-label={`Delete step ${idx + 1}`}
                            className="text-muted-foreground transition-colors hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 truncate text-muted-foreground">
                      {idx === 0 ? 'Initial email' : `Wait ${s.delayDays}d`}
                    </p>
                    <p className="mt-0.5 truncate font-medium text-foreground">
                      {s.subject}
                    </p>
                  </div>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={addSequenceStep}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add step
                </Button>
              </div>

              <div className="space-y-4 lg:col-span-3">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/40 p-3">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-accent" />
                      <label className="text-xs font-medium">
                        Delay (days):
                        <input
                          type="number"
                          min={0}
                          max={365}
                          value={currentSeqStep.delayDays}
                          onChange={(e) => {
                            const val = Number.parseInt(e.target.value, 10) || 0;
                            setSteps((prev) =>
                              prev.map((item, i) =>
                                i === activeSeqIdx
                                  ? { ...item, delayDays: val }
                                  : item,
                              ),
                            );
                          }}
                          className="ml-2 w-20 rounded-lg border border-border bg-surface px-2 py-1 text-xs text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                        />
                      </label>
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={currentSeqStep.enabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSteps((prev) =>
                          prev.map((item, i) =>
                            i === activeSeqIdx
                              ? { ...item, enabled: checked }
                              : item,
                          ),
                        );
                      }}
                    />
                    Step enabled
                  </label>
                </div>

                <EmailEditor
                  workspaceId={workspaceId}
                  emailAccountId={emailAccountId || null}
                  subject={currentSeqStep.subject}
                  bodyText={currentSeqStep.bodyText}
                  bodyHtml={currentSeqStep.bodyHtml ?? ''}
                  onChange={(next) => {
                    setSteps((prev) =>
                      prev.map((item, i) =>
                        i === activeSeqIdx
                          ? {
                              ...item,
                              subject: next.subject,
                              bodyText: next.bodyText,
                              bodyHtml: next.bodyHtml,
                            }
                          : item,
                      ),
                    );
                  }}
                />
              </div>
            </div>
          )}

          {stepIdx === 4 && (
            <div className="space-y-4">
              <div className="grid gap-4 rounded-2xl border border-border bg-surface-muted/40 p-4 sm:grid-cols-2">
                <FormField label="Sending window start (hour 0-23)">
                  <Input
                    type="number"
                    min={0}
                    max={23}
                    value={sendingWindowStart}
                    onChange={(e) =>
                      setSendingWindowStart(
                        Number.parseInt(e.target.value, 10) || 0,
                      )
                    }
                  />
                </FormField>
                <FormField label="Sending window end (hour 0-23)">
                  <Input
                    type="number"
                    min={0}
                    max={23}
                    value={sendingWindowEnd}
                    onChange={(e) =>
                      setSendingWindowEnd(
                        Number.parseInt(e.target.value, 10) || 0,
                      )
                    }
                  />
                </FormField>
                <FormField label="Timezone (IANA)">
                  <Select
                    value={sendingTimezone}
                    onChange={(e) => setSendingTimezone(e.target.value)}
                  >
                    <option value="UTC">UTC</option>
                    <option value="America/New_York">America/New_York</option>
                    <option value="America/Chicago">America/Chicago</option>
                    <option value="America/Los_Angeles">
                      America/Los_Angeles
                    </option>
                    <option value="Europe/London">Europe/London</option>
                    <option value="Europe/Berlin">Europe/Berlin</option>
                  </Select>
                </FormField>
                <FormField label="Daily send limit">
                  <Input
                    type="number"
                    min={1}
                    max={2000}
                    value={dailyLimit}
                    onChange={(e) =>
                      setDailyLimit(Number.parseInt(e.target.value, 10) || 50)
                    }
                  />
                </FormField>
              </div>

              <div className="space-y-1.5 rounded-2xl border border-border bg-surface-muted/40 p-4">
                <span className="block text-sm font-medium">Sending days</span>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((w) => {
                    const active = sendingDays.includes(w.day);
                    return (
                      <button
                        key={w.day}
                        type="button"
                        onClick={() => toggleDay(w.day)}
                        className={cn(
                          'rounded-lg border px-3 py-1 text-xs font-medium transition-colors',
                          active
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-border bg-surface text-muted-foreground hover:border-accent/30 hover:text-foreground',
                        )}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-surface-muted/40 p-4">
                <FormField
                  label="Optional start date & time"
                  hint="Leave blank to start sending immediately on launch."
                >
                  <Input
                    type="datetime-local"
                    value={scheduledAtLocal}
                    onChange={(e) => setScheduledAtLocal(e.target.value)}
                  />
                </FormField>
              </div>
            </div>
          )}

          {stepIdx === 5 && (
            <div className="space-y-3 rounded-2xl border border-border bg-surface p-5 text-sm shadow-card">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Campaign Name</span>
                <span className="font-medium">{name || '—'}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Lead List</span>
                <span className="font-medium">
                  {selectedList
                    ? `${selectedList.name} (${selectedList.leadCount} leads)`
                    : 'Not selected'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Sending Account</span>
                <span className="font-medium">
                  {selectedAccount?.emailAddress ?? 'Not selected'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Enabled Steps</span>
                <span className="font-medium">
                  {steps.filter((s) => s.enabled).length} of {steps.length}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Schedule Window</span>
                <span className="font-medium">
                  {sendingWindowStart}:00 – {sendingWindowEnd}:00 (
                  {sendingTimezone})
                </span>
              </div>
            </div>
          )}

          {stepIdx === 6 && (
            <div className="space-y-4">
              {launchSummary ? (
                <div className="space-y-3 rounded-2xl border border-success/30 bg-success/10 p-5 text-sm text-success">
                  <p className="font-medium">{launchSummary}</p>
                  <Button onClick={onClose}>Done</Button>
                </div>
              ) : (
                <div className="space-y-4 rounded-2xl border border-border bg-surface p-5 text-sm shadow-card">
                  <p className="text-muted-foreground">
                    Launching will enroll non-suppressed leads from{' '}
                    <strong>{selectedList?.name ?? 'the selected list'}</strong> and
                    queue initial sequence jobs respecting your sending window.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => void handleSaveDraft()}
                      disabled={
                        !name.trim() ||
                        createCampaign.isPending ||
                        updateCampaign.isPending
                      }
                    >
                      Save as Draft
                    </Button>
                    <Button
                      onClick={() => void handleLaunch()}
                      disabled={
                        !name.trim() ||
                        createCampaign.isPending ||
                        updateCampaign.isPending ||
                        launchCampaign.isPending
                      }
                    >
                      {launchCampaign.isPending
                        ? 'Launching...'
                        : 'Launch Campaign'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <Button
            type="button"
            variant="secondary"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          >
            Previous
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={
                !name.trim() || createCampaign.isPending || updateCampaign.isPending
              }
              onClick={() => void handleSaveDraft()}
            >
              Save Draft
            </Button>
            {stepIdx < WIZARD_STEPS.length - 1 && (
              <Button
                type="button"
                onClick={() =>
                  setStepIdx((i) => Math.min(WIZARD_STEPS.length - 1, i + 1))
                }
              >
                Next
              </Button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
