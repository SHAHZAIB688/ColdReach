import { Module } from '@nestjs/common';

import { OwnerModule } from '../owner/owner.module.js';
import { SendingModule } from '../sending/sending.module.js';
import { DiscoveryController } from './discovery.controller.js';
import { DiscoveryService } from './discovery.service.js';

@Module({
  imports: [OwnerModule, SendingModule],
  controllers: [DiscoveryController],
  providers: [DiscoveryService],
})
export class DiscoveryModule {}
