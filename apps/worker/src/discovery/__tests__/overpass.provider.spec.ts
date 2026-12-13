import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildOverpassQuery,
  buildOverpassRegionsQuery,
  parseOverpassBusinesses,
  type OverpassElement,
} from '../overpass.provider.js';

describe('Overpass provider', () => {
  it('builds country-boundary and nested location searches from ISO codes', () => {
    const query = buildOverpassQuery({
      countryCode: 'gb',
      location: {
        region: 'Greater London',
        city: 'London',
        postalCode: 'SW1A 1AA',
      },
      categories: ['recruitment'],
      keywords: [],
      limit: 25,
    });

    assert.match(query, /"ISO3166-1"="GB"/);
    assert.match(query, /map_to_area/);
    assert.match(query, /"name"="Greater London"/);
    assert.match(query, /"name"="London"/);
    assert.match(query, /"addr:postcode"="SW1A 1AA"/);
    assert.match(query, /out center 25/);
  });

  it('rejects invalid codes and provider limits rather than issuing broad queries', () => {
    assert.throws(
      () =>
        buildOverpassQuery({
          countryCode: 'ZZ',
          categories: ['healthcare'],
          keywords: [],
          limit: 10,
        }),
      /country code is not valid/,
    );
    assert.throws(
      () =>
        buildOverpassQuery({
          countryCode: 'CA',
          categories: ['healthcare'],
          keywords: [],
          limit: 51,
        }),
      /safe range/,
    );
  });

  it('resolves subdivision batches from the selected country boundary', () => {
    const query = buildOverpassRegionsQuery('CA');
    assert.match(query, /"ISO3166-1"="CA"/);
    assert.match(query, /admin_level"="4"/);
    assert.match(query, /out tags 5/);
  });

  it('escapes keyword regex operators and extracts only named businesses with source ids', () => {
    const query = buildOverpassQuery({
      countryCode: 'PK',
      categories: ['digital-marketing'],
      keywords: ['web+dev'],
      limit: 5,
    });
    assert.match(query, /web\\\+dev/);

    const elements: OverpassElement[] = [
      {
        type: 'node',
        id: 11,
        lat: 24.86,
        lon: 67.01,
        tags: {
          name: 'Example Studio',
          office: 'advertising',
          website: 'https://example.test',
          email: 'hello@example.test',
          'addr:city': 'Karachi',
        },
      },
      {
        type: 'relation',
        id: 12,
        tags: { name: 'Pakistan', boundary: 'administrative', office: 'company' },
      },
      {
        type: 'node',
        id: 13,
        tags: { office: 'advertising' },
      },
    ];

    const results = parseOverpassBusinesses(elements, ['digital-marketing']);
    assert.equal(results.length, 1);
    assert.equal(results[0].sourceId, 'node/11');
    assert.equal(results[0].email, 'hello@example.test');
    assert.equal(results[0].city, 'Karachi');
    assert.equal(results[0].score, 60);
  });
});
