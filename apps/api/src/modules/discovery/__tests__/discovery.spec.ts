import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { COUNTRIES, isCountryCode } from '@coldreach/shared';

import { startDiscoverySchema } from '../discovery.schemas.js';

describe('dynamic country discovery validation', () => {
  it('accepts ISO codes from countries outside an initial target-market list', () => {
    for (const code of ['AE', 'PK', 'FR', 'CA', 'JP', 'BR']) {
      assert.equal(isCountryCode(code), true);
      assert.ok(COUNTRIES.some((country) => country.code === code));
    }

    assert.equal(isCountryCode('ZZ'), false);
    assert.equal(isCountryCode('GBR'), false);
  });

  it('validates multiple dynamic country codes and provider-safe job limits', () => {
    const request = {
      countries: ['ae', 'PK', 'FR'],
      categories: ['healthcare'],
      locations: { AE: { city: 'Dubai' } },
      keywords: ['clinic'],
      resultLimit: 100,
      minimumScore: 20,
      websiteRequired: false,
      publicEmailRequired: false,
      excludePreviouslyDiscovered: true,
      excludeExistingLeads: true,
    };

    const parsed = startDiscoverySchema.safeParse(request);
    assert.equal(parsed.success, true);
    if (parsed.success) assert.deepEqual(parsed.data.countries, ['AE', 'PK', 'FR']);

    assert.equal(
      startDiscoverySchema.safeParse({ ...request, countries: ['ZZ'] }).success,
      false,
    );
    assert.equal(
      startDiscoverySchema.safeParse({ ...request, resultLimit: 251 }).success,
      false,
    );
    assert.equal(
      startDiscoverySchema.safeParse({
        ...request,
        categories: ['custom'],
        keywords: [],
        locations: { DE: { city: 'Berlin' } },
      }).success,
      false,
    );
  });
});
