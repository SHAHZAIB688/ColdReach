export interface LeadTemplateFields {
  firstName?: string | null;
  lastName?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
  email?: string | null;
  website?: string | null;
  country?: string | null;
  customFields?: Record<string, string | number | boolean | null> | null;
}

export function renderTemplateForLead(
  template: string,
  lead: LeadTemplateFields,
): string {
  const map: Record<string, string> = {};
  const setVal = (key: string, val: unknown) => {
    if (val !== undefined && val !== null) {
      const s = String(val).trim();
      if (s.length > 0) map[key.toLowerCase()] = s;
    }
  };
  setVal('firstName', lead.firstName);
  setVal('lastName', lead.lastName);
  setVal('company', lead.companyName);
  setVal('companyName', lead.companyName);
  setVal('jobTitle', lead.jobTitle);
  setVal('email', lead.email);
  setVal('website', lead.website);
  setVal('country', lead.country);
  if (lead.customFields) {
    for (const [k, v] of Object.entries(lead.customFields)) {
      setVal(k, v);
    }
  }

  return template.replace(
    /\{\{\s*([a-zA-Z0-9_.-]+)(?:\|([^}]*))?\s*\}\}/g,
    (_m, rawVar: string, fallback?: string) => {
      const v = map[rawVar.toLowerCase()];
      if (v !== undefined) return v;
      if (fallback !== undefined) return fallback.trim();
      return '';
    },
  );
}
