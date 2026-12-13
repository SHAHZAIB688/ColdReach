import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { Badge } from '../components/ui/badge.js';
import { Button } from '../components/ui/button.js';
import { Card, CardTitle } from '../components/ui/card.js';
import { EmptyState } from '../components/ui/empty-state.js';
import { ApiError, apiFetch, getApiUrl } from '../lib/api-client.js';

describe('Web API client and UI components', () => {
  it('builds normalized API URLs', () => {
    const url = getApiUrl('/auth/me');
    assert.ok(url.toString().endsWith('/api/v1/auth/me'));
  });

  it('apiFetch sends credentials include and throws ApiError on error responses', async () => {
    const originalFetch = globalThis.fetch;
    let capturedCredentials: RequestCredentials | undefined;

    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedCredentials = init?.credentials;
      return new Response(
        JSON.stringify({ statusCode: 401, message: 'Authentication required.' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    try {
      await assert.rejects(
        () => apiFetch('auth/me'),
        (err: unknown) =>
          err instanceof ApiError &&
          err.statusCode === 401 &&
          err.message === 'Authentication required.',
      );
      assert.equal(capturedCredentials, 'include');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('renders reusable UI primitives cleanly', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        Card,
        null,
        React.createElement(CardTitle, null, 'Overview'),
        React.createElement(Badge, { variant: 'success', children: 'ACTIVE' }),
        React.createElement(Button, { variant: 'primary' }, 'Launch'),
        React.createElement(EmptyState, {
          title: 'No items',
          description: 'Nothing here yet.',
        }),
      ),
    );

    assert.match(html, /Overview/);
    assert.match(html, /ACTIVE/);
    assert.match(html, /Launch/);
    assert.match(html, /No items/);
  });
});
