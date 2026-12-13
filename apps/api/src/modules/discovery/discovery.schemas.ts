import { z } from 'zod';
import {
  DISCOVERY_CATEGORIES,
  DISCOVERY_REVIEW_STATUSES,
  isCountryCode,
} from '@coldreach/shared';

const countryCodeSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .refine(isCountryCode, 'Use a valid ISO 3166-1 alpha-2 country code.');

const locationSchema = z.object({
  region: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(24).optional(),
  customArea: z.string().trim().max(120).optional(),
});

export const startDiscoverySchema = z
  .object({
    countries: z.array(countryCodeSchema).min(1).max(10),
    locations: z
      .record(z.string(), locationSchema)
      .optional()
      .transform((locations) =>
        Object.fromEntries(
          Object.entries(locations ?? {}).map(([countryCode, location]) => [
            countryCode.trim().toUpperCase(),
            location,
          ]),
        ),
      ),
    categories: z.array(z.enum(DISCOVERY_CATEGORIES)).min(1).max(12),
    keywords: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
    resultLimit: z.number().int().min(1).max(250),
    minimumScore: z.number().int().min(0).max(100),
    websiteRequired: z.boolean(),
    publicEmailRequired: z.boolean(),
    excludePreviouslyDiscovered: z.boolean(),
    excludeExistingLeads: z.boolean(),
  })
  .superRefine((value, context) => {
    if (new Set(value.countries).size !== value.countries.length) {
      context.addIssue({
        code: 'custom',
        path: ['countries'],
        message: 'Select each country only once.',
      });
    }
    if (new Set(value.categories).size !== value.categories.length) {
      context.addIssue({
        code: 'custom',
        path: ['categories'],
        message: 'Select each category only once.',
      });
    }
    if (value.categories.includes('custom') && (value.keywords?.length ?? 0) === 0) {
      context.addIssue({
        code: 'custom',
        path: ['keywords'],
        message: 'Add a keyword when using a custom category.',
      });
    }
    for (const countryCode of Object.keys(value.locations)) {
      if (!value.countries.includes(countryCode)) {
        context.addIssue({
          code: 'custom',
          path: ['locations', countryCode],
          message: 'A location filter must belong to a selected country.',
        });
      }
    }
  });

export const updateSavedCountrySchema = z.object({
  countryCode: countryCodeSchema,
  saved: z.boolean(),
});

export const discoveryResultsQuerySchema = z.object({
  jobId: z.string().trim().min(1).optional(),
  country: countryCodeSchema.optional(),
  city: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  minimumScore: z.coerce.number().int().min(0).max(100).optional(),
  website: z.enum(['any', 'yes', 'no']).default('any'),
  email: z.enum(['any', 'yes', 'no']).default('any'),
  reviewStatus: z.enum(DISCOVERY_REVIEW_STATUSES).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const updateReviewStatusSchema = z.object({
  reviewStatus: z.enum(DISCOVERY_REVIEW_STATUSES),
});

export type StartDiscoveryDto = z.infer<typeof startDiscoverySchema>;
export type UpdateSavedCountryDto = z.infer<typeof updateSavedCountrySchema>;
export type DiscoveryResultsQueryDto = z.infer<typeof discoveryResultsQuerySchema>;
