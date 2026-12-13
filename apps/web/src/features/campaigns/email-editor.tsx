'use client';

import { Bold, Eye, Italic, Link2, List, Send } from 'lucide-react';
import { useRef, useState } from 'react';
import type { PreviewEmailResponse } from '@coldreach/shared';

import {
  Badge,
  Button,
  FormField,
  Input,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import { usePreviewEmail, useSendTestEmail } from './use-campaigns';

const VARIABLES = [
  '{{firstName}}',
  '{{lastName}}',
  '{{company}}',
  '{{jobTitle}}',
];

export function EmailEditor({
  workspaceId,
  emailAccountId,
  subject,
  bodyText,
  bodyHtml,
  onChange,
}: {
  workspaceId: string | null;
  emailAccountId: string | null;
  subject: string;
  bodyText: string;
  bodyHtml: string;
  onChange: (next: { subject: string; bodyText: string; bodyHtml: string }) => void;
}) {
  const previewEmail = usePreviewEmail(workspaceId);
  const sendTestEmail = useSendTestEmail(workspaceId);

  const [tab, setTab] = useState('rich');
  const [preview, setPreview] = useState<PreviewEmailResponse | null>(null);
  const [testToEmail, setTestToEmail] = useState('');
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const richRef = useRef<HTMLDivElement>(null);

  const insertVariable = (variable: string) => {
    if (tab === 'plain') {
      onChange({ subject, bodyText: `${bodyText}${variable}`, bodyHtml });
    } else {
      const nextHtml = `${bodyHtml}${variable}`;
      const nextText = `${bodyText}${variable}`;
      onChange({ subject, bodyText: nextText, bodyHtml: nextHtml });
      if (richRef.current) {
        richRef.current.innerHTML = nextHtml;
      }
    }
  };

  const applyFormat = (command: 'bold' | 'italic' | 'insertUnorderedList') => {
    document.execCommand(command);
    if (richRef.current) {
      onChange({
        subject,
        bodyText: richRef.current.innerText,
        bodyHtml: richRef.current.innerHTML,
      });
    }
  };

  const applyLink = () => {
    const url = window.prompt('Enter link URL (https://...)');
    if (url) {
      document.execCommand('createLink', false, url);
      if (richRef.current) {
        onChange({
          subject,
          bodyText: richRef.current.innerText,
          bodyHtml: richRef.current.innerHTML,
        });
      }
    }
  };

  const handleLoadPreview = async () => {
    if (!workspaceId) return;
    const res = await previewEmail.mutateAsync({
      subject,
      bodyText: bodyText || ' ',
      bodyHtml: bodyHtml || null,
    });
    setPreview(res);
  };

  const handleSendTest = async () => {
    if (!workspaceId || !emailAccountId || !testToEmail.trim()) return;
    setTestError(null);
    setTestMessage(null);
    try {
      await sendTestEmail.mutateAsync({
        emailAccountId,
        toEmail: testToEmail.trim(),
        subject,
        bodyText: bodyText || ' ',
        bodyHtml: bodyHtml || null,
      });
      setTestMessage(`Test email queued for ${testToEmail.trim()}.`);
    } catch (err) {
      setTestError(
        err instanceof ApiError ? err.message : 'Unable to send test email.',
      );
    }
  };

  return (
    <div className="space-y-4">
      <FormField label="Subject" htmlFor="step-subject">
        <Input
          id="step-subject"
          value={subject}
          onChange={(e) =>
            onChange({ subject: e.target.value, bodyText, bodyHtml })
          }
          placeholder="Quick question about {{company}}"
        />
      </FormField>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">
          Variables:
        </span>
        {VARIABLES.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => insertVariable(v)}
            className="rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs font-mono text-foreground hover:bg-muted"
          >
            {v}
          </button>
        ))}
      </div>

      <Tabs
        value={tab}
        onValueChange={(next) => {
          setTab(next);
          if (next === 'preview') {
            void handleLoadPreview();
          }
        }}
        defaultValue="rich"
      >
        <TabsList>
          <TabsTrigger value="rich">Rich Text</TabsTrigger>
          <TabsTrigger value="plain">Plain Text</TabsTrigger>
          <TabsTrigger value="preview">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              Preview & Test
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="rich">
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="flex items-center gap-1 border-b border-border bg-muted/40 px-2 py-1.5">
              <button
                type="button"
                onClick={() => applyFormat('bold')}
                aria-label="Bold"
                className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => applyFormat('italic')}
                aria-label="Italic"
                className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => applyFormat('insertUnorderedList')}
                aria-label="Bullet list"
                className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={applyLink}
                aria-label="Insert link"
                className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Link2 className="h-4 w-4" />
              </button>
            </div>
            <div
              ref={richRef}
              contentEditable
              suppressContentEditableWarning
              dangerouslySetInnerHTML={{ __html: bodyHtml }}
              onInput={(e) => {
                const el = e.currentTarget;
                onChange({
                  subject,
                  bodyText: el.innerText,
                  bodyHtml: el.innerHTML,
                });
              }}
              className="min-h-[160px] p-3 text-sm text-foreground focus:outline-none"
            />
          </div>
        </TabsContent>

        <TabsContent value="plain">
          <Textarea
            rows={7}
            value={bodyText}
            onChange={(e) =>
              onChange({ subject, bodyText: e.target.value, bodyHtml })
            }
            placeholder="Hi {{firstName}},&#10;&#10;Noticed your work at {{company}}..."
          />
        </TabsContent>

        <TabsContent value="preview">
          <div className="space-y-4 rounded-xl border border-border bg-muted/20 p-4">
            {previewEmail.isPending ? (
              <p className="text-xs text-muted-foreground">
                Rendering preview...
              </p>
            ) : preview ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    Subject: {preview.subject || '(empty)'}
                  </p>
                  {preview.missingVariables.length > 0 && (
                    <Badge variant="warning">
                      Missing: {preview.missingVariables.join(', ')}
                    </Badge>
                  )}
                </div>
                <div className="whitespace-pre-wrap rounded-lg border border-border bg-surface p-3 text-sm text-foreground">
                  {preview.bodyText}
                </div>
              </div>
            ) : null}

            <div className="border-t border-border pt-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Send a test email using sample lead data
              </p>
              <div className="flex flex-wrap gap-2">
                <Input
                  type="email"
                  value={testToEmail}
                  onChange={(e) => setTestToEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="max-w-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={!emailAccountId || !testToEmail.trim() || sendTestEmail.isPending}
                  onClick={() => void handleSendTest()}
                >
                  <Send className="h-3.5 w-3.5" />
                  Send test
                </Button>
              </div>
              {!emailAccountId && (
                <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                  Select a sending account in Step 3 to send a test email.
                </p>
              )}
              {testMessage && (
                <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                  {testMessage}
                </p>
              )}
              {testError && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {testError}
                </p>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
