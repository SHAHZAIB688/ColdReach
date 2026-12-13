import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';

import { Public } from '../auth/auth.decorators.js';
import { BillingService } from './billing.service.js';

@Controller('billing/webhooks')
export class BillingWebhookController {
  constructor(private readonly billingService: BillingService) {}

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('stripe')
  async handleStripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ): Promise<{ received: true; deduplicated: boolean }> {
    const rawBody = req.rawBody ?? JSON.stringify(req.body ?? {});
    if (!rawBody) {
      throw new BadRequestException('Empty webhook payload.');
    }
    return this.billingService.processWebhook(rawBody, signature);
  }
}
