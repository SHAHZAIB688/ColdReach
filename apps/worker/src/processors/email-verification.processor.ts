import { Processor, WorkerHost } from '@nestjs/bullmq';
import {
  QUEUE_NAMES,
  type EmailVerificationJobPayload,
} from '@coldreach/shared';
import type { Job } from 'bullmq';

import { PrismaService } from '../common/prisma.service.js';
import { DnsEmailVerifierService } from '../verification/dns-email-verifier.service.js';
import type { EmailVerificationOutput } from '../verification/verification-provider.interface.js';

@Processor(QUEUE_NAMES.EMAIL_VERIFICATION, {
  concurrency: 5,
  limiter: { max: 20, duration: 1000 },
})
export class EmailVerificationProcessor extends WorkerHost {
  constructor(
    private readonly prisma: PrismaService,
    private readonly verifier: DnsEmailVerifierService,
  ) {
    super();
  }

  async process(
    job: Job<EmailVerificationJobPayload>,
  ): Promise<EmailVerificationOutput> {
    const { workspaceId, leadId, email } = job.data;
    const output = await this.verifier.verify(email);

    await this.prisma.client.$transaction(async (tx) => {
      await tx.lead.updateMany({
        where: { id: leadId, workspaceId },
        data: { verificationStatus: output.status },
      });

      const result = await tx.emailVerificationResult.create({
        data: {
          workspaceId,
          leadId,
          email: email.trim().toLowerCase(),
          status: output.status,
          provider: output.provider,
          syntaxValid: output.syntaxValid,
          domainValid: output.domainValid,
          dnsValid: output.dnsValid,
          mxFound: output.mxFound,
          isDisposable: output.isDisposable,
          isRoleBased: output.isRoleBased,
          reason: output.reason,
        },
      });

      await tx.usageRecord.create({
        data: {
          workspaceId,
          metric: 'EMAIL_VERIFIED',
          quantity: 1,
          unit: 'verification',
          sourceId: result.id,
        },
      });
    });

    return output;
  }
}
