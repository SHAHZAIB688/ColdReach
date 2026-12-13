'use client';

import { ExternalLink, Receipt } from 'lucide-react';
import { useState } from 'react';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Card,
  EmptyState,
  SearchInput,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui';
import { AdminErrorBanner, useDebouncedValue } from '@/features/admin/admin-ui';
import { useAdminPayments } from '@/features/admin/use-admin';
import { formatCents, formatDate } from '@/features/admin/admin-utils';

function paymentTone(status: string): 'default' | 'success' | 'warning' | 'danger' {
  const normalized = status.toLowerCase();
  if (normalized === 'paid' || normalized === 'succeeded') return 'success';
  if (normalized === 'open' || normalized === 'pending') return 'warning';
  if (normalized === 'void' || normalized === 'failed' || normalized === 'uncollectible') {
    return 'danger';
  }
  return 'default';
}

export default function AdminPaymentsPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const { data: payments = [], isLoading, isError, error } =
    useAdminPayments(debouncedSearch);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Monetization"
        icon={<Receipt className="h-5 w-5" />}
        title="Payments"
        description="Invoice and payment history recorded by the billing provider. ColdReach never stores raw card data."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by workspace or invoice id"
            aria-label="Search payments"
            className="w-full sm:max-w-xs"
          />
          <span className="text-xs text-muted-foreground sm:ml-auto">
            {isLoading ? 'Loading…' : `${payments.length} record${payments.length === 1 ? '' : 's'}`}
          </span>
        </div>
      </Card>

      {isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load payments." />
      ) : isLoading ? (
        <TableSkeleton rows={6} />
      ) : payments.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-5 w-5" />}
          title="No payments recorded"
          description="Invoices issued by the billing provider will appear here once a workspace subscribes to a paid plan."
        />
      ) : (
        <Table className="min-w-[960px]">
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Workspace</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Issued</TableHead>
              <TableHead className="text-right">Invoice link</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell className="font-mono text-xs">{payment.providerInvoiceId}</TableCell>
                <TableCell className="font-medium">{payment.workspaceName}</TableCell>
                <TableCell className="text-muted-foreground">{payment.provider}</TableCell>
                <TableCell className="tabular-nums">
                  {formatCents(payment.amountCents, payment.currency)}
                </TableCell>
                <TableCell>
                  <Badge variant={paymentTone(payment.status)}>{payment.status}</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDate(payment.issuedAt)}
                </TableCell>
                <TableCell className="text-right">
                  {payment.hostedInvoiceUrl ? (
                    <a
                      href={payment.hostedInvoiceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                    >
                      Open invoice
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
