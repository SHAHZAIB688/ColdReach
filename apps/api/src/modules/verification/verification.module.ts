import { Module } from '@nestjs/common';

import { SendingModule } from '../sending/sending.module.js';
import { WorkspaceModule } from '../workspaces/workspace.module.js';
import { VerificationController } from './verification.controller.js';
import { VerificationService } from './verification.service.js';

@Module({
  imports: [WorkspaceModule, SendingModule],
  controllers: [VerificationController],
  providers: [VerificationService],
  exports: [VerificationService],
})
export class VerificationModule {}
