import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { SeoAdminController } from './seo-admin.controller.js';
import { SeoPublicController } from './seo-public.controller.js';
import { SeoService } from './seo.service.js';

@Module({
  imports: [PrismaModule, AuditModule, IdentityModule],
  controllers: [SeoAdminController, SeoPublicController],
  providers: [SeoService],
  exports: [SeoService],
})
export class SeoModule {}
