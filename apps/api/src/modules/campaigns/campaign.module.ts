import { Module } from '@nestjs/common';

import { SendingModule } from '../sending/sending.module.js';
import { OwnerModule } from '../owner/owner.module.js';
import { CampaignController } from './campaign.controller.js';
import { CampaignService } from './campaign.service.js';

@Module({
  imports: [OwnerModule, SendingModule],
  controllers: [CampaignController],
  providers: [CampaignService],
  exports: [CampaignService],
})
export class CampaignModule {}
