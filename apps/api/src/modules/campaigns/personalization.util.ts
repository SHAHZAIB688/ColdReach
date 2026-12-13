export interface PersonalizationContext {
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
  email?: string | null;
  website?: string | null;
  country?: string | null;
  customFields?: Record<string, string | number | boolean | null> | null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildLookupMap(ctx: PersonalizationContext): Record<string, string> {
  const map: Record<string, string> = {};
  const setIfPresent = (key: string, val: string | number | boolean | null | undefined) => {
    if (val !== undefined && val !== null) {
      const str = String(val).trim();
      if (str.length > 0) {
        map[key.toLowerCase()] = str;
      }
    }
  };

  setIfPresent('firstName', ctx.firstName);
  setIfPresent('lastName', ctx.lastName);
  setIfPresent('company', ctx.company ?? ctx.companyName);
  setIfPresent('companyName', ctx.companyName ?? ctx.company);
  setIfPresent('jobTitle', ctx.jobTitle);
  setIfPresent('email', ctx.email);
  setIfPresent('website', ctx.website);
  setIfPresent('country', ctx.country);

  if (ctx.customFields) {
    for (const [k, v] of Object.entries(ctx.customFields)) {
      setIfPresent(k, v);
    }
  }

  return map;
}

export function renderPersonalizationTemplate(
  template: string,
  context: PersonalizationContext,
  options?: { htmlEscape?: boolean },
): { rendered: string; missingVariables: string[] } {
  const lookup = buildLookupMap(context);
  const missingSet = new Set<string>();

  const rendered = template.replace(
    /\{\{\s*([a-zA-Z0-9_.-]+)(?:\|([^}]*))?\s*\}\}/g,
    (_match, rawVar: string, fallback?: string) => {
      const key = rawVar.toLowerCase();
      const value = lookup[key];
      if (value !== undefined) {
        return options?.htmlEscape ? escapeHtml(value) : value;
      }
      if (fallback !== undefined) {
        const trimmedFallback = fallback.trim();
        return options?.htmlEscape ? escapeHtml(trimmedFallback) : trimmedFallback;
      }
      missingSet.add(rawVar);
      return '';
    },
  );

  return {
    rendered,
    missingVariables: Array.from(missingSet),
  };
}
