import type { LeadColumnMappingTarget } from '@coldreach/shared';

export interface ParsedCsvResult {
  headers: string[];
  rows: Record<string, string>[];
}

export function parseCsv(rawInput: string): ParsedCsvResult {
  const input = rawInput.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]!;
    const nextChar = input[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (char === '\r' && nextChar === '\n') {
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (inQuotes) {
    throw new Error('Malformed CSV: unclosed quoted field.');
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    records.push(currentRow);
  }

  const nonEmptyRecords = records.filter((row) =>
    row.some((cell) => cell.trim().length > 0),
  );

  if (nonEmptyRecords.length === 0) {
    throw new Error('CSV file is empty.');
  }

  const rawHeaders = nonEmptyRecords[0]!.map((h) => h.trim());
  if (rawHeaders.every((h) => h.length === 0)) {
    throw new Error('CSV header row cannot be empty.');
  }

  const seenHeaders = new Set<string>();
  const headers = rawHeaders.map((header, idx) => {
    const base = header.length > 0 ? header : `column_${idx + 1}`;
    let candidate = base;
    let counter = 2;
    while (seenHeaders.has(candidate)) {
      candidate = `${base}_${counter}`;
      counter += 1;
    }
    seenHeaders.add(candidate);
    return candidate;
  });

  const rows: Record<string, string>[] = [];
  for (let r = 1; r < nonEmptyRecords.length; r += 1) {
    const rowValues = nonEmptyRecords[r]!;
    const rowObj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c += 1) {
      rowObj[headers[c]!] = (rowValues[c] ?? '').trim();
    }
    rows.push(rowObj);
  }

  return { headers, rows };
}

const HEADER_ALIASES: Record<string, LeadColumnMappingTarget> = {
  email: 'email',
  emailaddress: 'email',
  workemail: 'email',
  firstname: 'firstName',
  fname: 'firstName',
  givenname: 'firstName',
  lastname: 'lastName',
  lname: 'lastName',
  surname: 'lastName',
  familyname: 'lastName',
  company: 'companyName',
  companyname: 'companyName',
  organization: 'companyName',
  org: 'companyName',
  jobtitle: 'jobTitle',
  title: 'jobTitle',
  role: 'jobTitle',
  position: 'jobTitle',
  website: 'website',
  domain: 'website',
  companywebsite: 'website',
  url: 'website',
  country: 'country',
  nation: 'country',
  linkedin: 'linkedinUrl',
  linkedinurl: 'linkedinUrl',
  linkedinprofile: 'linkedinUrl',
  tags: 'tags',
  tag: 'tags',
  status: 'status',
  verificationstatus: 'verificationStatus',
  verification: 'verificationStatus',
};

export function suggestColumnMapping(
  headers: string[],
): Record<string, LeadColumnMappingTarget> {
  const mapping: Record<string, LeadColumnMappingTarget> = {};
  const usedTargets = new Set<LeadColumnMappingTarget>();

  for (const header of headers) {
    const normalized = header.toLowerCase().replace(/[^a-z0-9]/g, '');
    const match = HEADER_ALIASES[normalized];
    if (match && !usedTargets.has(match)) {
      mapping[header] = match;
      usedTargets.add(match);
    } else {
      mapping[header] = 'custom';
    }
  }

  return mapping;
}

function escapeCsvCell(rawValue: string): string {
  // Neutralize spreadsheet formula injection characters.
  const safeValue = /^[=+\-@\t\r]/.test(rawValue) ? `'${rawValue}` : rawValue;
  if (/[",\r\n]/.test(safeValue)) {
    return `"${safeValue.replace(/"/g, '""')}"`;
  }
  return safeValue;
}

export function serializeCsv(
  headers: string[],
  rows: Array<Record<string, string>>,
): string {
  const lines: string[] = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h] ?? '')).join(','));
  }
  return lines.join('\r\n');
}
