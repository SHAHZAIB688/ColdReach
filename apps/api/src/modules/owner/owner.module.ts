import { Module } from '@nestjs/common';

import { OwnerAuthGuard } from './owner.guards.js';

@Module({
  providers: [OwnerAuthGuard],
  exports: [OwnerAuthGuard],
})
export class OwnerModule {}
