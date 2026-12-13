import { Injectable } from '@nestjs/common';
import {
  getCountry,
  isCountryCode,
  type DiscoveryCategory,
  type DiscoveryLocation,
} from '@coldreach/shared';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
export const MAX_RESULTS_PER_COUNTRY = 50;
export const MAX_REGION_BATCHES_PER_COUNTRY = 5;
const REGION_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const categoryTags: Record<DiscoveryCategory, Array<[string, string]>> = {
  'digital-marketing': [['office', 'advertising|marketing']],
  recruitment: [['office', 'employment_agency']],
  'real-estate': [['office', 'estate_agent']],
  healthcare: [['amenity', 'clinic|doctors|dentist|hospital']],
  'e-commerce': [['shop', 'online_shop']],
  saas: [['craft', 'software']],
  logistics: [['office', 'logistics|transport'], ['amenity', 'post_office']],
  consulting: [['office', 'consulting']],
  construction: [['craft', 'builder'], ['office', 'construction']],
  education: [['amenity', 'school|college|university|language_school']],
  manufacturing: [['craft', 'manufacturer'], ['industrial', 'factory']],
  custom: [['office', 'company']],
};

export interface OverpassBusiness {
  sourceType: 'node' | 'way' | 'relation';
  sourceId: string;
  name: string;
  category: DiscoveryCategory;
  website: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
  score: number;
}

export interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
  remark?: string;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === 'string')
  );
}

function isOverpassElement(value: unknown): value is OverpassElement {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  if (!('type' in value) || typeof value.type !== 'string') return false;
  if (!('id' in value) || typeof value.id !== 'number') return false;

  if ('tags' in value && value.tags !== undefined && !isStringRecord(value.tags)) {
    return false;
  }
  if ('lat' in value && value.lat !== undefined && typeof value.lat !== 'number') {
    return false;
  }
  if ('lon' in value && value.lon !== undefined && typeof value.lon !== 'number') {
    return false;
  }
  if ('center' in value && value.center !== undefined) {
    if (typeof value.center !== 'object' || value.center === null || Array.isArray(value.center)) {
      return false;
    }
    if ('lat' in value.center && value.center.lat !== undefined && typeof value.center.lat !== 'number') {
      return false;
    }
    if ('lon' in value.center && value.center.lon !== undefined && typeof value.center.lon !== 'number') {
      return false;
    }
  }
  return true;
}

function parseOverpassResponse(value: unknown): OverpassResponse {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new OverpassProviderError('OpenStreetMap returned an unreadable response.');
  }
  if ('remark' in value && value.remark !== undefined && typeof value.remark !== 'string') {
    throw new OverpassProviderError('OpenStreetMap returned an invalid response message.');
  }
  if (
    'elements' in value &&
    value.elements !== undefined &&
    (!Array.isArray(value.elements) || !value.elements.every(isOverpassElement))
  ) {
    throw new OverpassProviderError('OpenStreetMap returned invalid map elements.');
  }
  return {
    ...('elements' in value && Array.isArray(value.elements)
      ? { elements: value.elements }
      : {}),
    ...('remark' in value && typeof value.remark === 'string'
      ? { remark: value.remark }
      : {}),
  };
}

export class OverpassProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OverpassProviderError';
  }
}

function escapeQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]/g, ' ');
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mergeTagValues(categories: DiscoveryCategory[]): Map<string, Set<string>> {
  const tags = new Map<string, Set<string>>();
  for (const category of categories) {
    for (const [key, values] of categoryTags[category]) {
      const current = tags.get(key) ?? new Set<string>();
      for (const value of values.split('|')) current.add(value);
      tags.set(key, current);
    }
  }
  return tags;
}

export function buildOverpassQuery(input: {
  countryCode: string;
  location?: DiscoveryLocation;
  categories: DiscoveryCategory[];
  keywords: string[];
  limit: number;
}): string {
  const countryCode = input.countryCode.trim().toUpperCase();
  if (!isCountryCode(countryCode)) {
    throw new OverpassProviderError('The selected country code is not valid.');
  }
  if (input.limit < 1 || input.limit > MAX_RESULTS_PER_COUNTRY) {
    throw new OverpassProviderError('The provider result limit is outside the safe range.');
  }
  if (input.categories.length === 0) {
    throw new OverpassProviderError('Select at least one business category.');
  }

  const filters = [...mergeTagValues(input.categories)].map(
    ([key, values]) =>
      `["${key}"~"${escapeQueryValue([...values].join('|'))}",i]`,
  );
  const keywordPattern = input.keywords
    .map((keyword) => escapeQueryValue(escapeRegex(keyword.trim())))
    .filter(Boolean)
    .join('|');
  if (keywordPattern) {
    filters.push(`["name"~"${keywordPattern}",i]`);
  } else {
    filters.push('["name"]');
  }

  const location = input.location ?? {};
  const postcodeFilter = location.postalCode?.trim()
    ? `["addr:postcode"="${escapeQueryValue(location.postalCode.trim())}"]`
    : '';
  let parentArea = 'countryArea';
  const locationAreas: string[] = [];

  for (const [areaName, value] of [
    ['region', location.region],
    ['city', location.city],
    ['customArea', location.customArea],
  ] as const) {
    const name = value?.trim();
    if (!name) continue;
    const escapedName = escapeQueryValue(name);
    const relationSet = `${areaName}Relation`;
    const nextArea = `${areaName}Area`;
    locationAreas.push(
      `rel(area.${parentArea})["boundary"="administrative"]["name"="${escapedName}"]->.${relationSet};`,
      `.${relationSet} map_to_area -> .${nextArea};`,
    );
    parentArea = nextArea;
  }

  const areaSelectors = [...filters.map((filter) => `nwr${filter}${postcodeFilter}(area.${parentArea});`)];
  return [
    '[out:json][timeout:30][maxsize:10000000];',
    `rel["boundary"="administrative"]["admin_level"="2"]["ISO3166-1"="${countryCode}"]->.countryBoundary;`,
    '.countryBoundary map_to_area -> .countryArea;',
    ...locationAreas,
    '.countryBoundary out tags;',
    '(',
    ...areaSelectors,
    ');',
    `out center ${input.limit};`,
  ].join('\n');
}

function firstTag(tags: Record<string, string>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = tags[key]?.trim();
    if (value) return value;
  }
  return null;
}

function categoryFor(
  tags: Record<string, string>,
  selected: DiscoveryCategory[],
): DiscoveryCategory {
  for (const category of selected) {
    if (
      categoryTags[category].some(([key, values]) =>
        values.split('|').some((value) => tags[key]?.toLowerCase() === value),
      )
    ) {
      return category;
    }
  }
  return selected[0];
}

function scoreBusiness(business: Omit<OverpassBusiness, 'score'>): number {
  return Math.min(
    100,
    (business.website ? 25 : 0) +
      (business.email ? 25 : 0) +
      (business.phone ? 15 : 0) +
      (business.address ? 15 : 0) +
      (business.city ? 10 : 0) +
      (business.region ? 10 : 0),
  );
}

export function buildOverpassRegionsQuery(countryCode: string): string {
  const normalizedCode = countryCode.trim().toUpperCase();
  if (!isCountryCode(normalizedCode)) {
    throw new OverpassProviderError('The selected country code is not valid.');
  }
  return [
    '[out:json][timeout:20][maxsize:5000000];',
    `rel["boundary"="administrative"]["admin_level"="2"]["ISO3166-1"="${normalizedCode}"]->.countryBoundary;`,
    '.countryBoundary map_to_area -> .countryArea;',
    'rel(area.countryArea)["boundary"="administrative"]["admin_level"="4"]->.regions;',
    '.regions out tags 5;',
  ].join('\n');
}

export function parseOverpassBusinesses(
  elements: OverpassElement[],
  categories: DiscoveryCategory[],
): OverpassBusiness[] {
  if (categories.length === 0) {
    throw new OverpassProviderError('Select at least one business category.');
  }

  const businesses: OverpassBusiness[] = [];
  const seen = new Set<string>();

  for (const element of elements) {
    const tags = element.tags ?? {};
    const hasBusinessTag = [
      tags.office,
      tags.amenity,
      tags.shop,
      tags.craft,
      tags.industrial,
    ].some(Boolean);
    if (
      (element.type !== 'node' && element.type !== 'way' && element.type !== 'relation') ||
      tags.boundary === 'administrative' ||
      !hasBusinessTag
    ) {
      continue;
    }
    const name = tags.name?.trim();
    if (!name) continue;

    const sourceId = `${element.type}/${element.id}`;
    if (seen.has(sourceId)) continue;
    seen.add(sourceId);

    const latitude = element.lat ?? element.center?.lat ?? null;
    const longitude = element.lon ?? element.center?.lon ?? null;
    const addressParts = [
      firstTag(tags, 'addr:street'),
      firstTag(tags, 'addr:housenumber'),
      firstTag(tags, 'addr:postcode'),
    ].filter((part): part is string => part !== null);
    const partial = {
      sourceType: element.type,
      sourceId,
      name,
      category: categoryFor(tags, categories),
      website: firstTag(tags, 'contact:website', 'website', 'url'),
      email: firstTag(tags, 'contact:email', 'email')?.toLowerCase() ?? null,
      phone: firstTag(tags, 'contact:phone', 'phone'),
      address: addressParts.length > 0 ? addressParts.join(', ') : null,
      city: firstTag(tags, 'addr:city', 'addr:town', 'addr:village', 'addr:suburb'),
      region: firstTag(tags, 'addr:state', 'addr:province', 'addr:region'),
      postalCode: firstTag(tags, 'addr:postcode'),
      latitude,
      longitude,
    };
    businesses.push({ ...partial, score: scoreBusiness(partial) });
  }

  return businesses;
}

@Injectable()
export class OverpassProvider {
  private readonly regionCache = new Map<string, { expiresAt: number; names: string[] }>();

  async getRegions(countryCode: string): Promise<string[]> {
    const country = getCountry(countryCode);
    if (!country) throw new OverpassProviderError('The selected country is not supported.');
    const cached = this.regionCache.get(country.code);
    if (cached && cached.expiresAt > Date.now()) return [...cached.names];

    const response = await this.request(
      buildOverpassRegionsQuery(countryCode),
      country.name,
    );
    const names = (response.elements ?? [])
      .filter(
        (element) =>
          element.type === 'relation' &&
          element.tags?.boundary === 'administrative' &&
          element.tags.admin_level === '4',
      )
      .map((element) => element.tags?.name?.trim())
      .filter((name): name is string => Boolean(name));
    const regions = [...new Set(names)].slice(0, MAX_REGION_BATCHES_PER_COUNTRY);
    this.regionCache.set(country.code, {
      names: regions,
      expiresAt: Date.now() + REGION_CACHE_TTL_MS,
    });
    return [...regions];
  }

  async search(input: {
    countryCode: string;
    location?: DiscoveryLocation;
    categories: DiscoveryCategory[];
    keywords: string[];
    limit: number;
  }): Promise<OverpassBusiness[]> {
    const country = getCountry(input.countryCode);
    if (!country) throw new OverpassProviderError('The selected country is not supported.');

    const payload = await this.request(
      buildOverpassQuery(input),
      country.name,
    );
    return parseOverpassBusinesses(payload.elements ?? [], input.categories);
  }

  private async request(query: string, countryName: string): Promise<OverpassResponse> {
    const response = await fetch(OVERPASS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'User-Agent': 'ColdReach Lead Finder',
      },
      body: new URLSearchParams({
        data: query,
      }),
      signal: AbortSignal.timeout(35_000),
    }).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'network error';
      throw new OverpassProviderError(`OpenStreetMap request failed: ${message}`);
    });

    if (!response.ok) {
      throw new OverpassProviderError(
        `OpenStreetMap returned ${response.status} for ${countryName}.`,
      );
    }

    let responseBody: unknown;
    try {
      responseBody = await response.json();
    } catch {
      throw new OverpassProviderError('OpenStreetMap returned an unreadable response.');
    }
    const payload = parseOverpassResponse(responseBody);
    if (payload.remark) {
      throw new OverpassProviderError(`OpenStreetMap could not complete this query: ${payload.remark}`);
    }
    return payload;
  }
}
