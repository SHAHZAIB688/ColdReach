'use client';

import { useState, type FormEvent } from 'react';

import { Button, FormField, Input, Textarea } from '@/components/ui';

export function ContactForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!email.includes('@') || message.trim().length < 8 || name.trim().length < 2) {
      setError('Enter your name, a valid email, and a message of at least 8 characters.');
      setReady(false);
      return;
    }
    setError(null);
    setReady(true);
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FormField label="Name" htmlFor="contact-name">
        <Input
          id="contact-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
        />
      </FormField>
      <FormField label="Email" htmlFor="contact-email">
        <Input
          id="contact-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
        />
      </FormField>
      <FormField label="Message" htmlFor="contact-message">
        <Textarea
          id="contact-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={5}
        />
      </FormField>
      {error && <p className="text-sm text-danger">{error}</p>}
      <Button type="submit">Review message</Button>
      {ready && (
        <div className="rounded-xl border border-border bg-muted/60 p-4 text-sm leading-6 text-foreground">
          <p className="font-medium">This message was not sent.</p>
          <p className="mt-1 text-muted-foreground">
            ColdReach has no public contact inbox configured, so the form does not store or
            deliver messages. Copy the text below if you need to send it another way.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-surface p-3 text-xs whitespace-pre-wrap">
            {`${name} <${email}>\n\n${message}`}
          </pre>
        </div>
      )}
    </form>
  );
}
