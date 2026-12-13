'use client';

import { Check, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import type {
  CsvImportPreviewResponse,
  CsvImportSummary,
  LeadColumnMappingTarget,
  LeadListItem,
} from '@coldreach/shared';

import {
  Badge,
  Button,
  Dialog,
  FormField,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import { useImportCsv, usePreviewCsv } from './use-leads';

const MAPPING_OPTIONS: Array<{ value: LeadColumnMappingTarget; label: string }> = [
  { value: 'email', label: 'Email (Required)' },
  { value: 'firstName', label: 'First Name' },
  { value: 'lastName', label: 'Last Name' },
  { value: 'companyName', label: 'Company' },
  { value: 'jobTitle', label: 'Job Title' },
  { value: 'website', label: 'Website / Domain' },
  { value: 'country', label: 'Country' },
  { value: 'linkedinUrl', label: 'LinkedIn URL' },
  { value: 'tags', label: 'Tags' },
  { value: 'status', label: 'Lead Status' },
  { value: 'verificationStatus', label: 'Verification Status' },
  { value: 'custom', label: 'Custom Field' },
  { value: 'ignore', label: 'Ignore Column' },
];

const STEP_LABELS = ['Upload file', 'Map columns', 'Review results'];

export function CsvImportWizard({
  open,
  onClose,
  workspaceId,
  lists,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string | null;
  lists: LeadListItem[];
}) {
  const previewCsv = usePreviewCsv(workspaceId);
  const importCsv = useImportCsv(workspaceId);

  const [csvContent, setCsvContent] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [targetListId, setTargetListId] = useState('');
  const [preview, setPreview] = useState<CsvImportPreviewResponse | null>(null);
  const [mapping, setMapping] = useState<Record<string, LeadColumnMappingTarget>>({});
  const [summary, setSummary] = useState<CsvImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setCsvContent('');
    setFileName(null);
    setTargetListId('');
    setPreview(null);
    setMapping({});
    setSummary(null);
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    const text = await file.text();
    setCsvContent(text);
    try {
      const res = await previewCsv.mutateAsync(text);
      setPreview(res);
      setMapping(res.suggestedMapping);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to parse CSV file.');
    }
  };

  const handleCommit = async () => {
    if (!csvContent) return;
    setError(null);
    try {
      const res = await importCsv.mutateAsync({
        csvContent,
        mapping,
        ...(targetListId ? { listId: targetListId } : {}),
      });
      setSummary(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'CSV import failed.');
    }
  };

  const step = summary ? 3 : preview ? 2 : 1;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Import Leads from CSV"
      description="Upload a CSV, map columns, validate rows, and deduplicate automatically."
      className="max-h-[90vh] max-w-3xl overflow-y-auto"
    >
      <div className="space-y-5">
        {/* Stepper */}
        <ol className="flex flex-wrap items-center gap-3">
          {STEP_LABELS.map((label, idx) => {
            const index = idx + 1;
            const state =
              step > index ? 'done' : step === index ? 'active' : 'upcoming';
            return (
              <li key={label} className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold ${
                    state === 'active'
                      ? 'grad-primary text-white shadow-sm'
                      : state === 'done'
                        ? 'bg-success/15 text-success'
                        : 'bg-surface-muted text-muted-foreground'
                  }`}
                >
                  {state === 'done' ? <Check className="h-3.5 w-3.5" /> : index}
                </span>
                <span
                  className={`text-xs font-medium ${
                    state === 'upcoming' ? 'text-muted-foreground' : 'text-foreground'
                  }`}
                >
                  {label}
                </span>
                {idx < STEP_LABELS.length - 1 && (
                  <span className="mx-1 h-px w-8 bg-border" />
                )}
              </li>
            );
          })}
        </ol>

        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </div>
        )}

        {summary ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-border bg-surface-muted/50 p-3">
                <p className="text-xs text-muted-foreground">Total Rows</p>
                <p className="mt-1 text-xl font-semibold">{summary.totalRows}</p>
              </div>
              <div className="rounded-2xl border border-success/30 bg-success/10 p-3">
                <p className="text-xs text-success">Imported</p>
                <p className="mt-1 text-xl font-semibold text-success">
                  {summary.importedCount}
                </p>
              </div>
              <div className="rounded-2xl border border-warning/30 bg-warning/10 p-3">
                <p className="text-xs text-warning">Duplicates Skipped</p>
                <p className="mt-1 text-xl font-semibold text-warning">
                  {summary.duplicateInFileCount + summary.duplicateInWorkspaceCount}
                </p>
              </div>
              <div className="rounded-2xl border border-danger/30 bg-danger/10 p-3">
                <p className="text-xs text-danger">Invalid Rows</p>
                <p className="mt-1 text-xl font-semibold text-danger">
                  {summary.invalidCount}
                </p>
              </div>
            </div>

            {summary.errors.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">
                  Row validation errors (showing up to 100)
                </p>
                <div className="max-h-48 overflow-y-auto rounded-xl border border-border bg-surface-muted/50 p-3 text-xs">
                  {summary.errors.map((item, idx) => (
                    <div
                      key={`${item.rowNumber}-${idx}`}
                      className="flex justify-between gap-3 border-b border-border py-1.5 last:border-b-0"
                    >
                      <span className="font-medium">
                        Row {item.rowNumber}
                        {item.email ? ` (${item.email})` : ''}
                      </span>
                      <span className="text-danger">{item.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button variant="secondary" onClick={reset}>
                Import another file
              </Button>
              <Button onClick={handleClose}>Done</Button>
            </div>
          </div>
        ) : !preview ? (
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-muted/30 px-6 py-10 text-center transition-colors hover:border-accent/40 hover:bg-muted/50">
              <span className="grad-soft mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-accent shadow-sm">
                <Upload className="h-5 w-5" />
              </span>
              <span className="text-sm font-medium text-foreground">
                {fileName ? fileName : 'Choose a CSV file to upload'}
              </span>
              <span className="mt-1 text-xs text-muted-foreground">
                UTF-8 CSV up to 10 MB
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
            </label>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/50 px-3 py-2.5">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium">{fileName}</span>
                <Badge variant="info">{preview.totalRows} rows detected</Badge>
              </div>
              <Button size="sm" variant="secondary" onClick={reset}>
                Choose different file
              </Button>
            </div>

            {lists.length > 0 && (
              <FormField label="Assign imported leads to list (optional)" htmlFor="csv-list">
                <Select
                  id="csv-list"
                  value={targetListId}
                  onChange={(e) => setTargetListId(e.target.value)}
                >
                  <option value="">Do not assign to a list</option>
                  {lists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.name}
                    </option>
                  ))}
                </Select>
              </FormField>
            )}

            <div className="space-y-2.5">
              <p className="text-sm font-medium text-foreground">Map CSV columns</p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {preview.headers.map((header) => (
                  <div
                    key={header}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/40 px-3 py-2"
                  >
                    <span className="truncate text-xs font-medium text-foreground">
                      {header}
                    </span>
                    <Select
                      value={mapping[header] ?? 'ignore'}
                      onChange={(e) =>
                        setMapping((prev) => ({
                          ...prev,
                          [header]: e.target.value as LeadColumnMappingTarget,
                        }))
                      }
                      className="w-44 py-1 text-xs"
                    >
                      {MAPPING_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-sm font-medium text-foreground">
                Preview (first {preview.sampleRows.length} rows)
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    {preview.headers.slice(0, 5).map((h) => (
                      <TableHead key={h}>{h}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.sampleRows.slice(0, 5).map((row, idx) => (
                    <TableRow key={idx}>
                      {preview.headers.slice(0, 5).map((h) => (
                        <TableCell key={h} className="max-w-[160px] truncate text-xs">
                          {row[h] || '—'}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                onClick={() => void handleCommit()}
                disabled={importCsv.isPending}
              >
                {importCsv.isPending ? 'Importing...' : `Import ${preview.totalRows} rows`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
