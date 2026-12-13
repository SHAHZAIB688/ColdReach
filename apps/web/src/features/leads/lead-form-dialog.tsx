'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type {
  LeadItem,
  LeadListItem,
  LeadStatus,
  LeadVerificationStatus,
} from '@coldreach/shared';
import { z } from 'zod';

import { Button, Dialog, FormField, Input, Select, Textarea } from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import { useCreateLead, useUpdateLead } from './use-leads';

const leadFormSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.'),
  firstName: z.string().trim().max(120).optional(),
  lastName: z.string().trim().max(120).optional(),
  companyName: z.string().trim().max(180).optional(),
  jobTitle: z.string().trim().max(180).optional(),
  website: z.string().trim().max(255).optional(),
  country: z.string().trim().max(100).optional(),
  linkedinUrl: z.string().trim().max(500).optional(),
  status: z.enum(['NEW', 'CONTACTED', 'REPLIED', 'BOUNCED', 'UNSUBSCRIBED']),
  verificationStatus: z.enum([
    'UNVERIFIED',
    'PENDING',
    'VALID',
    'INVALID',
    'RISKY',
    'UNKNOWN',
  ]),
  tagsText: z.string().optional(),
  customFieldsJson: z.string().optional(),
});

type LeadFormValues = z.infer<typeof leadFormSchema>;

export function LeadFormDialog({
  open,
  onClose,
  workspaceId,
  lead,
  lists,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string | null;
  lead: LeadItem | null;
  lists: LeadListItem[];
}) {
  const createLead = useCreateLead(workspaceId);
  const updateLead = useUpdateLead(workspaceId);
  const [selectedListIds, setSelectedListIds] = useState<string[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<LeadFormValues>({
    resolver: zodResolver(leadFormSchema),
    defaultValues: {
      email: '',
      firstName: '',
      lastName: '',
      companyName: '',
      jobTitle: '',
      website: '',
      country: '',
      linkedinUrl: '',
      status: 'NEW',
      verificationStatus: 'UNVERIFIED',
      tagsText: '',
      customFieldsJson: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (lead) {
      form.reset({
        email: lead.email,
        firstName: lead.firstName ?? '',
        lastName: lead.lastName ?? '',
        companyName: lead.companyName ?? '',
        jobTitle: lead.jobTitle ?? '',
        website: lead.website ?? '',
        country: lead.country ?? '',
        linkedinUrl: lead.linkedinUrl ?? '',
        status: lead.status,
        verificationStatus: lead.verificationStatus,
        tagsText: lead.tags.join(', '),
        customFieldsJson: lead.customFields
          ? JSON.stringify(lead.customFields, null, 2)
          : '',
      });
      setSelectedListIds(lead.lists.map((l) => l.id));
    } else {
      form.reset({
        email: '',
        firstName: '',
        lastName: '',
        companyName: '',
        jobTitle: '',
        website: '',
        country: '',
        linkedinUrl: '',
        status: 'NEW',
        verificationStatus: 'UNVERIFIED',
        tagsText: '',
        customFieldsJson: '',
      });
      setSelectedListIds([]);
    }
  }, [open, lead, form]);

  const toggleList = (listId: string) => {
    setSelectedListIds((prev) =>
      prev.includes(listId) ? prev.filter((id) => id !== listId) : [...prev, listId],
    );
  };

  const onSubmit = async (values: LeadFormValues) => {
    setServerError(null);
    let parsedCustomFields: Record<string, string | number | boolean | null> | null =
      null;

    if (values.customFieldsJson && values.customFieldsJson.trim().length > 0) {
      try {
        const parsed = JSON.parse(values.customFieldsJson) as unknown;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setServerError('Custom fields must be a valid JSON object.');
          return;
        }
        parsedCustomFields = parsed as Record<
          string,
          string | number | boolean | null
        >;
      } catch {
        setServerError('Custom fields must be valid JSON.');
        return;
      }
    }

    const tags = (values.tagsText ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      email: values.email,
      firstName: values.firstName || null,
      lastName: values.lastName || null,
      companyName: values.companyName || null,
      jobTitle: values.jobTitle || null,
      website: values.website || null,
      country: values.country || null,
      linkedinUrl: values.linkedinUrl || null,
      status: values.status as LeadStatus,
      verificationStatus: values.verificationStatus as LeadVerificationStatus,
      tags,
      customFields: parsedCustomFields,
      listIds: selectedListIds,
    };

    try {
      if (lead) {
        await updateLead.mutateAsync({ leadId: lead.id, input: payload });
      } else {
        await createLead.mutateAsync(payload);
      }
      onClose();
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : 'Unable to save lead.',
      );
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={lead ? 'Edit Lead' : 'Create Lead'}
      description="Store contact details, tags, verification status, and list memberships."
      className="max-h-[90vh] max-w-2xl overflow-y-auto"
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {serverError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Email *"
            htmlFor="lead-email"
            error={form.formState.errors.email?.message}
          >
            <Input
              id="lead-email"
              type="email"
              placeholder="alex@company.com"
              {...form.register('email')}
            />
          </FormField>

          <FormField label="Company" htmlFor="lead-company">
            <Input
              id="lead-company"
              placeholder="Acme Cloud"
              {...form.register('companyName')}
            />
          </FormField>

          <FormField label="First name" htmlFor="lead-first">
            <Input id="lead-first" placeholder="Alex" {...form.register('firstName')} />
          </FormField>

          <FormField label="Last name" htmlFor="lead-last">
            <Input id="lead-last" placeholder="Rivera" {...form.register('lastName')} />
          </FormField>

          <FormField label="Job title" htmlFor="lead-title">
            <Input
              id="lead-title"
              placeholder="VP of Revenue"
              {...form.register('jobTitle')}
            />
          </FormField>

          <FormField label="Website / Domain" htmlFor="lead-website">
            <Input
              id="lead-website"
              placeholder="https://acme.com"
              {...form.register('website')}
            />
          </FormField>

          <FormField label="Country" htmlFor="lead-country">
            <Input
              id="lead-country"
              placeholder="United States"
              {...form.register('country')}
            />
          </FormField>

          <FormField label="LinkedIn URL" htmlFor="lead-linkedin">
            <Input
              id="lead-linkedin"
              placeholder="https://linkedin.com/in/alex"
              {...form.register('linkedinUrl')}
            />
          </FormField>

          <FormField label="Lead status" htmlFor="lead-status">
            <Select id="lead-status" {...form.register('status')}>
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="REPLIED">Replied</option>
              <option value="BOUNCED">Bounced</option>
              <option value="UNSUBSCRIBED">Unsubscribed</option>
            </Select>
          </FormField>

          <FormField label="Verification status" htmlFor="lead-verification">
            <Select id="lead-verification" {...form.register('verificationStatus')}>
              <option value="UNVERIFIED">Unverified</option>
              <option value="PENDING">Pending</option>
              <option value="VALID">Valid</option>
              <option value="RISKY">Risky</option>
              <option value="INVALID">Invalid</option>
              <option value="UNKNOWN">Unknown</option>
            </Select>
          </FormField>
        </div>

        <FormField
          label="Tags"
          htmlFor="lead-tags"
          hint="Comma-separated tags, e.g. enterprise, saas, q1"
        >
          <Input
            id="lead-tags"
            placeholder="enterprise, outbound"
            {...form.register('tagsText')}
          />
        </FormField>

        {lists.length > 0 && (
          <div className="space-y-2.5 rounded-2xl border border-border bg-surface-muted/40 p-4">
            <span className="block text-sm font-medium text-foreground">
              Lead lists
            </span>
            <div className="flex flex-wrap gap-2">
              {lists.map((list) => {
                const checked = selectedListIds.includes(list.id);
                return (
                  <button
                    key={list.id}
                    type="button"
                    onClick={() => toggleList(list.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      checked
                        ? 'border-accent bg-accent text-accent-foreground'
                        : 'border-border bg-surface text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {list.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <FormField
          label="Custom fields (JSON)"
          htmlFor="lead-custom"
          hint='Optional key-value JSON object, e.g. {"employees": 120}'
        >
          <Textarea
            id="lead-custom"
            rows={3}
            placeholder='{"source": "conference"}'
            {...form.register('customFieldsJson')}
          />
        </FormField>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting
              ? 'Saving...'
              : lead
                ? 'Save changes'
                : 'Create lead'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
