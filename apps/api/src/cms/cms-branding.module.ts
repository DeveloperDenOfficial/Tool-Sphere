import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import {
  CmsBrandingAdminController,
  CmsBrandingPublicController,
} from './cms-branding.controller.js';
import { CmsBrandingService } from './cms-branding.service.js';

@Module({
  imports: [PrismaModule, AuditModule, IdentityModule],
  controllers: [CmsBrandingAdminController, CmsBrandingPublicController],
  providers: [CmsBrandingService],
  exports: [CmsBrandingService],
})
export class CmsBrandingModule {}
