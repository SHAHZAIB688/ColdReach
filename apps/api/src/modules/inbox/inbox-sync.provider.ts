import { Injectable, Optional } from '@nestjs/common';

export interface ProviderInboundMessage {
  providerMessageId: string;
  providerThreadId: string | null;
  fromEmail: string;
  toEmail: string;
  subject: string | null;
  textBody: string | null;
  receivedAt: Date;
}

function extractEmailAddress(rawHeader: string): string {
  const match = rawHeader.match(/<([^>]+)>/);
  const candidate = (match ? match[1] : rawHeader) ?? '';
  return candidate.trim().toLowerCase();
}

@Injectable()
export class InboxSyncProvider {
  private readonly fetchFn: typeof fetch;

  constructor(@Optional() fetchFn: typeof fetch = fetch) {
    this.fetchFn = fetchFn;
  }

  async fetchGmailInboundMessages(
    accessToken: string,
    maxResults = 20,
  ): Promise<ProviderInboundMessage[]> {
    const listRes = await this.fetchFn(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent('in:inbox')}&maxResults=${maxResults}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );

    if (!listRes.ok) {
      throw new Error(`Gmail messages list failed with status ${listRes.status}`);
    }

    const listJson = (await listRes.json().catch(() => ({}))) as {
      messages?: Array<{ id: string; threadId?: string }>;
    };
    const items = listJson.messages ?? [];
    const results: ProviderInboundMessage[] = [];

    for (const item of items) {
      const msgRes = await this.fetchFn(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(item.id)}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!msgRes.ok) continue;

      const msgJson = (await msgRes.json().catch(() => ({}))) as {
        id?: string;
        threadId?: string;
        snippet?: string;
        internalDate?: string;
        payload?: { headers?: Array<{ name: string; value: string }> };
      };

      const headers = msgJson.payload?.headers ?? [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ??
        '';

      const fromEmail = extractEmailAddress(getHeader('From'));
      if (!fromEmail || !fromEmail.includes('@')) continue;

      results.push({
        providerMessageId: msgJson.id ?? item.id,
        providerThreadId: msgJson.threadId ?? item.threadId ?? null,
        fromEmail,
        toEmail: extractEmailAddress(getHeader('To')),
        subject: getHeader('Subject') || null,
        textBody: msgJson.snippet ?? null,
        receivedAt: msgJson.internalDate
          ? new Date(Number(msgJson.internalDate))
          : new Date(),
      });
    }

    return results;
  }

  async fetchMicrosoftInboundMessages(
    accessToken: string,
    top = 20,
  ): Promise<ProviderInboundMessage[]> {
    const res = await this.fetchFn(
      `https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages?$top=${top}&$orderby=receivedDateTime desc&$select=id,conversationId,subject,bodyPreview,receivedDateTime,from,toRecipients`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );

    if (!res.ok) {
      throw new Error(
        `Microsoft Graph messages list failed with status ${res.status}`,
      );
    }

    const json = (await res.json().catch(() => ({}))) as {
      value?: Array<{
        id: string;
        conversationId?: string;
        subject?: string;
        bodyPreview?: string;
        receivedDateTime?: string;
        from?: { emailAddress?: { address?: string } };
        toRecipients?: Array<{ emailAddress?: { address?: string } }>;
      }>;
    };

    const results: ProviderInboundMessage[] = [];
    for (const msg of json.value ?? []) {
      const fromEmail =
        msg.from?.emailAddress?.address?.trim().toLowerCase() ?? '';
      if (!fromEmail) continue;

      results.push({
        providerMessageId: msg.id,
        providerThreadId: msg.conversationId ?? null,
        fromEmail,
        toEmail:
          msg.toRecipients?.[0]?.emailAddress?.address?.trim().toLowerCase() ??
          '',
        subject: msg.subject ?? null,
        textBody: msg.bodyPreview ?? null,
        receivedAt: msg.receivedDateTime
          ? new Date(msg.receivedDateTime)
          : new Date(),
      });
    }

    return results;
  }
}
