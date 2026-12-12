import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { DeveloperApiController } from './developer-api.controller.js';
import { DeveloperApiService } from './developer-api.service.js';

@Module({
  imports: [IdentityModule],
  controllers: [DeveloperApiController],
  providers: [DeveloperApiService],
  exports: [DeveloperApiService],
})
export class DeveloperApiModule {}
