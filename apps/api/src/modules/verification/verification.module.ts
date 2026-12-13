import { Module } from '@nestjs/common';

import { SendingModule } from '../sending/sending.module.js';
import { OwnerModule } from '../owner/owner.module.js';
import { VerificationController } from './verification.controller.js';
import { VerificationService } from './verification.service.js';

@Module({
  imports: [OwnerModule, SendingModule],
  controllers: [VerificationController],
  providers: [VerificationService],
  exports: [VerificationService],
})
export class VerificationModule {}
