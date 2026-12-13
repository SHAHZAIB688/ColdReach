import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import {
  DISCOVERY_CATEGORIES,
  getCountry,
  isCountryCode,
  QUEUE_NAMES,
  type DiscoveryJobPayload,
  type DiscoveryLocation,
  type StartDiscoveryRequest,
} from '@coldreach/shared';
import { PrismaService } from '../common/prisma.service.js';
import type { OverpassBusiness } from '../discovery/overpass.provider.js';
import {
  MAX_REGION_BATCHES_PER_COUNTRY,
  OverpassProvider,
} from '../discovery/overpass.provider.js';
import type { Job } from 'bullmq';
import { z } from 'zod';

const configSchema = z.object({
  countries: z.array(z.string()),
  locations: z.record(z.string(), z.object({
    region: z.string().optional(),
    city: z.string().optional(),
    postalCode: z.string().optional(),
    customArea: z.string().optional(),
  })).optional(),
  categories: z.array(z.enum(DISCOVERY_CATEGORIES)).min(1),
  keywords: z.array(z.string()).optional(),
  resultLimit: z.number().int().min(1).max(250),
  minimumScore: z.number().int().min(0).max(100),
  websiteRequired: z.boolean(),
  publicEmailRequired: z.boolean(),
  excludePreviouslyDiscovered: z.boolean(),
  excludeExistingLeads: z.boolean(),
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WEBSITE_PATTERN = /^(https?:\/\/)?[^\s.]+\.[^\s/]+/i;
const PROVIDER_INTERVAL_MS = 10_000;

function isPublicWebsite(value: string | null): boolean {
  return value !== null && WEBSITE_PATTERN.test(value);
}

function isPublicEmail(value: string | null): value is string {
  return value !== null && EMAIL_PATTERN.test(value);
}

function locationForCountry(
  locations: Record<string, DiscoveryLocation> | undefined,
  countryCode: string,
): DiscoveryLocation | undefined {
  return locations?.[countryCode];
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

@Injectable()
@Processor(QUEUE_NAMES.LEAD_DISCOVERY, { concurrency: 1 })
export class LeadDiscoveryProcessor extends WorkerHost {
  private readonly logger = new Logger(LeadDiscoveryProcessor.name);
  private lastProviderRequestAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly overpass: OverpassProvider,
  ) {
    super();
  }

  async process(job: Job<DiscoveryJobPayload>): Promise<void> {
    const discoveryJob = await this.prisma.client.discoveryJob.findUnique({
      where: { id: job.data.discoveryJobId },
    });
    if (!discoveryJob) {
      this.logger.warn(`Discovery job ${job.data.discoveryJobId} no longer exists.`);
      return;
    }

    const parsedConfig = configSchema.safeParse(discoveryJob.configuration);
    if (!parsedConfig.success) {
      await this.failJob(discoveryJob.id, 'The saved discovery configuration is invalid.');
      throw new Error('The saved discovery configuration is invalid.');
    }
    const config: StartDiscoveryRequest = parsedConfig.data;
    if (config.countries.some((countryCode) => !isCountryCode(countryCode))) {
      await this.failJob(discoveryJob.id, 'A saved country code is not valid.');
      throw new Error('A saved country code is not valid.');
    }

    await this.prisma.client.discoveryJob.update({
      where: { id: discoveryJob.id },
      data: { status: 'PROCESSING', progress: 0 },
    });

    let businessesFound = 0;
    let newLeadsSaved = 0;
    let duplicatesSkipped = 0;
    let publicContactDetailsFound = 0;
    let failedRequests = 0;
    let successfulRequests = 0;
    const failureMessages: string[] = [];

    try {
      for (const [index, countryCode] of config.countries.entries()) {
        if (businessesFound >= config.resultLimit) break;
        let countryBusinessesFound = 0;
        let locations = [locationForCountry(config.locations, countryCode) ?? {}];
        const selectedLocation = locations[0];
        const hasLocationFilter = Object.values(selectedLocation).some((value) => value?.trim());
        if (!hasLocationFilter) {
          const country = getCountry(countryCode);
          await this.waitForProviderSlot();
          await this.prisma.client.discoveryJob.update({
            where: { id: discoveryJob.id },
            data: {
              currentLocation: country ? `Finding mapped regions in ${country.name}` : countryCode,
              progress: Math.round((index / config.countries.length) * 100),
            },
          });
          try {
            const regions = await this.overpass.getRegions(countryCode);
            if (regions.length > 0) {
              locations = regions
                .slice(0, MAX_REGION_BATCHES_PER_COUNTRY)
                .map((region) => ({ region }));
            }
          } catch (error) {
            failedRequests += 1;
            const message = error instanceof Error ? error.message : 'Unknown provider failure.';
            failureMessages.push(`${countryCode}: ${message}`);
            this.logger.warn(`Unable to resolve regions for ${countryCode}: ${message}`);
            await this.updateProgress(discoveryJob.id, {
              completedCountries: index + 1,
              progress: Math.round(((index + 1) / config.countries.length) * 100),
              businessesFound,
              newLeadsSaved,
              duplicatesSkipped,
              publicContactDetailsFound,
              failedRequests,
              currentLocation: null,
            });
            continue;
          }
        }

        for (const [regionIndex, location] of locations.entries()) {
          const remaining = Math.min(
            config.resultLimit - businessesFound,
            50 - countryBusinessesFound,
          );
          if (remaining <= 0) break;

          const country = getCountry(countryCode);
          const locationLabel = [location.region, location.city, location.customArea]
            .filter(Boolean)
            .join(', ');
          const currentLocation = [country?.name ?? countryCode, locationLabel]
            .filter(Boolean)
            .join(' · ');
          await this.waitForProviderSlot();
          await this.updateProgress(discoveryJob.id, {
            currentLocation,
            progress: Math.round(
              ((index + regionIndex / locations.length) / config.countries.length) * 100,
            ),
          });

          let businesses: OverpassBusiness[];
          try {
            businesses = await this.overpass.search({
              countryCode,
              location,
              categories: config.categories,
              keywords: config.keywords ?? [],
              limit: Math.min(50, remaining),
            });
          } catch (error) {
            failedRequests += 1;
            const message = error instanceof Error ? error.message : 'Unknown provider failure.';
            failureMessages.push(`${countryCode}${locationLabel ? ` (${locationLabel})` : ''}: ${message}`);
            this.logger.warn(`Discovery job ${discoveryJob.id} failed for ${currentLocation}: ${message}`);
            await this.updateProgress(discoveryJob.id, {
              failedRequests,
              currentLocation,
            });
            continue;
          }

          successfulRequests += 1;
          countryBusinessesFound += businesses.length;
          businessesFound += businesses.length;
          const saved = await this.saveBusinesses(
            discoveryJob.userId,
            discoveryJob.id,
            countryCode,
            businesses,
            config,
          );
          newLeadsSaved += saved.newLeadsSaved;
          duplicatesSkipped += saved.duplicatesSkipped;
          publicContactDetailsFound += saved.publicContactDetailsFound;
          await this.updateProgress(discoveryJob.id, {
            progress: Math.round(
              ((index + (regionIndex + 1) / locations.length) / config.countries.length) * 100,
            ),
            businessesFound,
            newLeadsSaved,
            duplicatesSkipped,
            publicContactDetailsFound,
            failedRequests,
            currentLocation,
          });
        }

        await this.updateProgress(discoveryJob.id, {
          completedCountries: index + 1,
          progress: Math.round(((index + 1) / config.countries.length) * 100),
          businessesFound,
          newLeadsSaved,
          duplicatesSkipped,
          publicContactDetailsFound,
          failedRequests,
          currentLocation: null,
        });
      }

      if (successfulRequests === 0) {
        const errorMessage =
          failureMessages.join(' ') || 'No country searches were completed by the provider.';
        await this.failJob(discoveryJob.id, errorMessage, failedRequests);
        return;
      }

      await this.prisma.client.discoveryJob.update({
        where: { id: discoveryJob.id },
        data: {
          status: 'COMPLETED',
          progress: 100,
          currentLocation: null,
          completedAt: new Date(),
          errorMessage:
            failureMessages.length > 0
              ? `Some country searches failed. ${failureMessages.join(' ')}`
              : null,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unexpected discovery processing error.';
      await this.failJob(discoveryJob.id, message, failedRequests);
      throw error;
    }
  }

  private async waitForProviderSlot(): Promise<void> {
    const timeSincePrevious = Date.now() - this.lastProviderRequestAt;
    if (this.lastProviderRequestAt > 0 && timeSincePrevious < PROVIDER_INTERVAL_MS) {
      await delay(PROVIDER_INTERVAL_MS - timeSincePrevious);
    }
    this.lastProviderRequestAt = Date.now();
  }

  private async updateProgress(
    jobId: string,
    data: {
      completedCountries?: number;
      progress?: number;
      businessesFound?: number;
      newLeadsSaved?: number;
      duplicatesSkipped?: number;
      publicContactDetailsFound?: number;
      failedRequests?: number;
      currentLocation?: string | null;
    },
  ): Promise<void> {
    await this.prisma.client.discoveryJob.update({
      where: { id: jobId },
      data,
    });
  }

  private async saveBusinesses(
    userId: string,
    jobId: string,
    countryCode: string,
    businesses: OverpassBusiness[],
    config: StartDiscoveryRequest,
  ): Promise<{
    newLeadsSaved: number;
    duplicatesSkipped: number;
    publicContactDetailsFound: number;
  }> {
    const country = getCountry(countryCode);
    if (!country) throw new Error(`Country ${countryCode} is not available in the ISO dataset.`);

    const sourceIds = businesses.map((business) => business.sourceId);
    const previousResults =
      sourceIds.length > 0
        ? await this.prisma.client.discoveryResult.findMany({
            where: { userId, source: 'openstreetmap', sourceId: { in: sourceIds } },
          })
        : [];
    const previousBySourceId = new Map(
      previousResults.map((result) => [result.sourceId, result]),
    );
    const emails = [
      ...new Set(
        businesses
          .map((business) => business.email)
          .filter(isPublicEmail)
          .map((email) => email.toLowerCase()),
      ),
    ];
    const companyNames = [...new Set(businesses.map((business) => business.name))];
    const existingLeads =
      emails.length > 0 || companyNames.length > 0
        ? await this.prisma.client.lead.findMany({
            where: {
              OR: [
                ...(emails.length > 0 ? [{ email: { in: emails, mode: 'insensitive' as const } }] : []),
                ...(companyNames.length > 0
                  ? [
                      {
                        companyName: { in: companyNames, mode: 'insensitive' as const },
                        country: {
                          in: [country.name, countryCode],
                          mode: 'insensitive' as const,
                        },
                      },
                    ]
                  : []),
              ],
            },
            select: { id: true, email: true, companyName: true, country: true },
          })
        : [];
    const leadByEmail = new Map(
      existingLeads.map((lead) => [lead.email.toLowerCase(), lead.id]),
    );
    const countryAliases = new Set([country.name.toLowerCase(), countryCode.toLowerCase()]);
    const existingCompanyKeys = new Set(
      existingLeads.flatMap((lead) =>
        lead.companyName &&
        lead.country &&
        countryAliases.has(lead.country.toLowerCase())
          ? [`${lead.companyName.trim().toLowerCase()}|${country.name.toLowerCase()}`]
          : [],
      ),
    );

    let newLeadsSaved = 0;
    let duplicatesSkipped = 0;
    let publicContactDetailsFound = 0;

    for (const business of businesses) {
      const previous = previousBySourceId.get(business.sourceId);
      const city = business.city ?? config.locations?.[countryCode]?.city ?? null;
      const region =
        business.region ??
        config.locations?.[countryCode]?.region ??
        config.locations?.[countryCode]?.customArea ??
        null;
      const postalCode =
        business.postalCode ?? config.locations?.[countryCode]?.postalCode ?? null;
      if (previous && config.excludePreviouslyDiscovered) {
        duplicatesSkipped += 1;
        continue;
      }

      const email = isPublicEmail(business.email) ? business.email.toLowerCase() : null;
      const companyKey = `${business.name.trim().toLowerCase()}|${country.name.toLowerCase()}`;
      if (
        config.excludeExistingLeads &&
        (existingCompanyKeys.has(companyKey) || (email !== null && leadByEmail.has(email)))
      ) {
        duplicatesSkipped += 1;
        continue;
      }
      if (
        business.score < config.minimumScore ||
        (config.websiteRequired && !isPublicWebsite(business.website)) ||
        (config.publicEmailRequired && !email)
      ) {
        continue;
      }

      let leadId = email ? leadByEmail.get(email) ?? null : null;
      if (email && leadId) {
        duplicatesSkipped += 1;
      } else if (email) {
        try {
          const lead = await this.prisma.client.lead.create({
            data: {
              email,
              companyName: business.name,
              website: business.website,
              country: country.name,
              tags: ['discovered', 'openstreetmap', business.category],
              customFields: {
                source: 'OpenStreetMap',
                sourceId: business.sourceId,
                countryCode,
                city: city ?? '',
                region: region ?? '',
                postalCode: postalCode ?? '',
                category: business.category,
              },
            },
            select: { id: true },
          });
          leadId = lead.id;
          leadByEmail.set(email, lead.id);
          newLeadsSaved += 1;
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          const matchingLead = await this.prisma.client.lead.findFirst({
            where: { email: { equals: email, mode: 'insensitive' } },
            select: { id: true },
          });
          if (!matchingLead) throw error;
          leadId = matchingLead.id;
          duplicatesSkipped += 1;
        }
      }

      if (business.website || email) publicContactDetailsFound += 1;

      await this.prisma.client.discoveryResult.upsert({
        where: {
          userId_source_sourceId: {
            userId,
            source: 'openstreetmap',
            sourceId: business.sourceId,
          },
        },
        create: {
          userId,
          jobId,
          source: 'openstreetmap',
          sourceType: business.sourceType,
          sourceId: business.sourceId,
          name: business.name,
          countryCode,
          countryName: country.name,
          ...(region ? { region } : {}),
          ...(city ? { city } : {}),
          ...(postalCode ? { postalCode } : {}),
          ...(business.address ? { address: business.address } : {}),
          category: business.category,
          ...(business.website ? { website: business.website } : {}),
          ...(email ? { email } : {}),
          ...(business.phone ? { phone: business.phone } : {}),
          ...(business.latitude !== null ? { latitude: business.latitude } : {}),
          ...(business.longitude !== null ? { longitude: business.longitude } : {}),
          score: Math.max(previous?.score ?? 0, business.score),
          leadId,
        },
        update: {
          jobId,
          lastFoundAt: new Date(),
          name: business.name,
          countryName: country.name,
          ...(region ? { region } : {}),
          ...(city ? { city } : {}),
          ...(postalCode ? { postalCode } : {}),
          ...(business.address ? { address: business.address } : {}),
          category: business.category,
          ...(business.website ? { website: business.website } : {}),
          ...(email ? { email } : {}),
          ...(business.phone ? { phone: business.phone } : {}),
          ...(business.latitude !== null ? { latitude: business.latitude } : {}),
          ...(business.longitude !== null ? { longitude: business.longitude } : {}),
          score: business.score,
          ...(leadId ? { leadId } : {}),
        },
      });
    }

    return { newLeadsSaved, duplicatesSkipped, publicContactDetailsFound };
  }

  private async failJob(
    jobId: string,
    errorMessage: string,
    failedRequests = 0,
  ): Promise<void> {
    await this.prisma.client.discoveryJob.update({
      where: { id: jobId },
      data: {
        status: 'FAILED',
        failedRequests,
        errorMessage,
        completedAt: new Date(),
      },
    });
  }
}
