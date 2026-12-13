import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  getCountry,
  isCountryCode,
  DISCOVERY_CATEGORIES,
  QUEUE_NAMES,
  type DiscoveryCategory,
  type DiscoveryJobItem,
  type DiscoveryJobPayload,
  type DiscoveryLocation,
  type DiscoveryResultItem,
  type DiscoveryResultsPage,
  type DiscoveryReviewStatus as SharedDiscoveryReviewStatus,
} from '@coldreach/shared';
import type { Prisma } from '@coldreach/database';
import type { Queue } from 'bullmq';

import { PrismaService } from '../../common/prisma/prisma.service.js';
import type {
  DiscoveryResultsQueryDto,
  StartDiscoveryDto,
} from './discovery.schemas.js';

const jobSelect = {
  id: true,
  status: true,
  progress: true,
  currentLocation: true,
  totalCountries: true,
  completedCountries: true,
  businessesFound: true,
  newLeadsSaved: true,
  duplicatesSkipped: true,
  publicContactDetailsFound: true,
  enrichmentSuccesses: true,
  verificationResults: true,
  failedRequests: true,
  errorMessage: true,
  createdAt: true,
  completedAt: true,
  configuration: true,
} satisfies Prisma.DiscoveryJobSelect;

function readConfigArray(
  configuration: Prisma.JsonValue,
  key: 'countries' | 'categories',
): string[] {
  if (
    typeof configuration !== 'object' ||
    configuration === null ||
    Array.isArray(configuration)
  ) {
    return [];
  }
  const values = configuration[key];
  return Array.isArray(values)
    ? values.filter((value): value is string => typeof value === 'string')
    : [];
}

function readConfigLocations(
  configuration: Prisma.JsonValue,
): Record<string, DiscoveryLocation> {
  if (
    typeof configuration !== 'object' ||
    configuration === null ||
    Array.isArray(configuration)
  ) {
    return {};
  }
  const locations = configuration.locations;
  if (typeof locations !== 'object' || locations === null || Array.isArray(locations)) {
    return {};
  }

  const parsed: Record<string, DiscoveryLocation> = {};
  for (const [countryCode, value] of Object.entries(locations)) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) continue;
    const location: DiscoveryLocation = {};
    for (const field of ['region', 'city', 'postalCode', 'customArea'] as const) {
      const fieldValue = value[field];
      if (typeof fieldValue === 'string') location[field] = fieldValue;
    }
    if (Object.keys(location).length > 0) parsed[countryCode] = location;
  }
  return parsed;
}

function toJobItem(job: Prisma.DiscoveryJobGetPayload<{ select: typeof jobSelect }>): DiscoveryJobItem {
  const countries = readConfigArray(job.configuration, 'countries');
  const categories = readConfigArray(job.configuration, 'categories').filter(
    (value): value is DiscoveryCategory =>
      DISCOVERY_CATEGORIES.some((category) => category === value),
  );
  return {
    id: job.id,
    status: job.status,
    countries,
    locations: readConfigLocations(job.configuration),
    categories,
    currentLocation: job.currentLocation,
    progress: job.progress,
    totalCountries: job.totalCountries,
    completedCountries: job.completedCountries,
    businessesFound: job.businessesFound,
    newLeadsSaved: job.newLeadsSaved,
    duplicatesSkipped: job.duplicatesSkipped,
    publicContactDetailsFound: job.publicContactDetailsFound,
    enrichmentSuccesses: job.enrichmentSuccesses,
    verificationResults: job.verificationResults,
    failedRequests: job.failedRequests,
    errorMessage: job.errorMessage,
    createdAt: job.createdAt.toISOString(),
    completedAt: job.completedAt?.toISOString() ?? null,
  };
}

function toResultItem(result: {
  id: string;
  jobId: string | null;
  name: string;
  countryCode: string;
  countryName: string;
  region: string | null;
  city: string | null;
  postalCode: string | null;
  address: string | null;
  category: string;
  website: string | null;
  email: string | null;
  phone: string | null;
  score: number;
  reviewStatus: SharedDiscoveryReviewStatus;
  source: string;
  sourceId: string;
  leadId: string | null;
  firstFoundAt: Date;
  lastFoundAt: Date;
}): DiscoveryResultItem {
  return {
    id: result.id,
    jobId: result.jobId,
    name: result.name,
    countryCode: result.countryCode,
    countryName: result.countryName,
    region: result.region,
    city: result.city,
    postalCode: result.postalCode,
    address: result.address,
    category: result.category,
    website: result.website,
    email: result.email,
    phone: result.phone,
    score: result.score,
    reviewStatus: result.reviewStatus,
    source: result.source,
    sourceId: result.sourceId,
    leadId: result.leadId,
    firstFoundAt: result.firstFoundAt.toISOString(),
    lastFoundAt: result.lastFoundAt.toISOString(),
  };
}

@Injectable()
export class DiscoveryService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.LEAD_DISCOVERY)
    private readonly discoveryQueue: Queue<DiscoveryJobPayload>,
  ) {}

  async getSavedCountries(userId: string) {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: { savedCountries: true },
    });
    if (!user) throw new NotFoundException('User not found.');

    return user.savedCountries
      .map((code) => getCountry(code))
      .filter((country) => country !== undefined);
  }

  async updateSavedCountry(
    userId: string,
    countryCode: string,
    saved: boolean,
  ) {
    const normalizedCode = countryCode.trim().toUpperCase();
    if (!isCountryCode(normalizedCode)) {
      throw new BadRequestException('Use a valid ISO 3166-1 alpha-2 country code.');
    }

    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: { savedCountries: true },
    });
    if (!user) throw new NotFoundException('User not found.');

    const savedCountries = new Set(user.savedCountries);
    if (saved) savedCountries.add(normalizedCode);
    else savedCountries.delete(normalizedCode);

    const updated = await this.prisma.client.user.update({
      where: { id: userId },
      data: { savedCountries: [...savedCountries].sort() },
      select: { savedCountries: true },
    });
    return updated.savedCountries
      .map((code) => getCountry(code))
      .filter((country) => country !== undefined);
  }

  async startJob(userId: string, input: StartDiscoveryDto): Promise<DiscoveryJobItem> {
    const countryCodes = [...new Set(input.countries.map((code) => code.toUpperCase()))];
    if (countryCodes.some((code) => !isCountryCode(code))) {
      throw new BadRequestException('One or more country codes are not supported ISO country codes.');
    }
    const activeJob = await this.prisma.client.discoveryJob.findFirst({
      where: {
        userId,
        status: { in: ['PENDING', 'PROCESSING'] },
      },
      select: { id: true },
    });
    if (activeJob) {
      throw new ConflictException('Wait for the current discovery job to finish before starting another.');
    }

    const job = await this.prisma.client.discoveryJob.create({
      data: {
        userId,
        totalCountries: countryCodes.length,
        configuration: {
          ...input,
          countries: countryCodes,
        } as Prisma.InputJsonValue,
      },
      select: jobSelect,
    });

    try {
      await this.discoveryQueue.add(
        'discover-businesses',
        { discoveryJobId: job.id },
        {
          jobId: `discovery:${job.id}`,
          attempts: 1,
          removeOnComplete: 100,
          removeOnFail: 100,
        },
      );
    } catch (error) {
      await this.prisma.client.discoveryJob.update({
        where: { id: job.id },
        data: {
          status: 'FAILED',
          failedRequests: 1,
          errorMessage: 'The discovery queue is unavailable. No provider search was started.',
          completedAt: new Date(),
        },
      });
      throw new ServiceUnavailableException(
        'The discovery queue is unavailable. Please try again shortly.',
        { cause: error },
      );
    }

    return toJobItem(job);
  }

  async getJob(userId: string, jobId: string): Promise<DiscoveryJobItem> {
    const job = await this.prisma.client.discoveryJob.findFirst({
      where: { id: jobId, userId },
      select: jobSelect,
    });
    if (!job) throw new NotFoundException('Discovery job not found.');
    return toJobItem(job);
  }

  async listResults(
    userId: string,
    query: DiscoveryResultsQueryDto,
  ): Promise<DiscoveryResultsPage> {
    const where: Prisma.DiscoveryResultWhereInput = {
      userId,
      ...(query.jobId ? { jobId: query.jobId } : {}),
      ...(query.country ? { countryCode: query.country } : {}),
      ...(query.city ? { city: { contains: query.city, mode: 'insensitive' } } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.minimumScore !== undefined ? { score: { gte: query.minimumScore } } : {}),
      ...(query.reviewStatus ? { reviewStatus: query.reviewStatus } : {}),
      ...(query.website === 'yes'
        ? { website: { not: null } }
        : query.website === 'no'
          ? { website: null }
          : {}),
      ...(query.email === 'yes'
        ? { email: { not: null } }
        : query.email === 'no'
          ? { email: null }
          : {}),
    };

    const [results, total] = await Promise.all([
      this.prisma.client.discoveryResult.findMany({
        where,
        orderBy: [{ score: 'desc' }, { lastFoundAt: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.client.discoveryResult.count({ where }),
    ]);

    return {
      data: results.map(toResultItem),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async updateReviewStatus(
    userId: string,
    resultId: string,
    reviewStatus: SharedDiscoveryReviewStatus,
  ): Promise<DiscoveryResultItem> {
    const updated = await this.prisma.client.discoveryResult.updateMany({
      where: { id: resultId, userId },
      data: { reviewStatus },
    });
    if (updated.count === 0) throw new NotFoundException('Discovery result not found.');

    const result = await this.prisma.client.discoveryResult.findFirstOrThrow({
      where: { id: resultId, userId },
    });
    return toResultItem(result);
  }
}
