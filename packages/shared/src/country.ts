import {
  getAlpha2Codes,
  getName,
  getNumericCodes,
  isValid,
  registerLocale,
} from 'i18n-iso-countries';
import enLocale from 'i18n-iso-countries/langs/en.json' with { type: 'json' };

registerLocale(enLocale);

export interface CountryInfo {
  code: string;
  name: string;
  flag: string;
}

const alpha2Codes = getAlpha2Codes();
const isoAlpha2Codes = new Set(Object.values(getNumericCodes()));

export const COUNTRIES: CountryInfo[] = [...isoAlpha2Codes]
  .map((code) => ({
    code,
    name: getName(code, 'en') ?? code,
    flag: String.fromCodePoint(
      ...Array.from(code, (character) => 127397 + character.charCodeAt(0)),
    ),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

export function isCountryCode(value: string): boolean {
  const code = value.trim().toUpperCase();
  return code.length === 2 && isValid(code) && code in alpha2Codes && isoAlpha2Codes.has(code);
}

export function getCountry(code: string): CountryInfo | undefined {
  const normalized = code.trim().toUpperCase();
  return COUNTRIES.find((country) => country.code === normalized);
}
