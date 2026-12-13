import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import type { HealthResponse } from '@coldreach/shared';

import { PrismaService } from '../../common/prisma/prisma.service.js';
import { Public } from '../auth/auth.decorators.js';

@Controller('health')
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  getHealth(): HealthResponse {
    return { status: 'ok' };
  }

  @Public()
  @Get('ready')
  async getReadiness(): Promise<{ status: 'ok'; database: 'up' }> {
    try {
      await this.prisma.client.$queryRawUnsafe('SELECT 1');
      return { status: 'ok', database: 'up' };
    } catch {
      throw new ServiceUnavailableException('Database connection is not ready.');
    }
  }
}
