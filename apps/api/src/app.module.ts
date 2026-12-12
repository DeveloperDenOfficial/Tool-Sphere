import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { AdminModule } from './admin/admin.module.js';
import { AiModule } from './ai/ai.module.js';
import { AuditModule } from './audit/audit.module.js';
import { BillingModule } from './billing/billing.module.js';
import { CmsBrandingModule } from './cms/cms-branding.module.js';
import { RateLimitMiddleware } from './common/rate-limit.middleware.js';
import { DeveloperApiModule } from './developer-api/developer-api.module.js';
import { EntitlementModule } from './entitlement/entitlement.module.js';
import { HealthController } from './health/health.controller.js';
import { IdentityModule } from './identity/identity.module.js';
import { CronController } from './internal/cron.controller.js';
import { LedgerModule } from './ledger/ledger.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { QueueModule } from './queue/queue.module.js';
import { SeoModule } from './seo/seo.module.js';
import { SsrfModule } from './ssrf/ssrf.module.js';
import { StorageModule } from './storage/storage.module.js';
import { ToolRegistryModule } from './tool-registry/tool-registry.module.js';
import { WorkspaceModule } from './workspace/workspace.module.js';

@Module({
  imports: [
    PrismaModule,
    QueueModule,
    AuditModule,
    AdminModule,
    IdentityModule,
    WorkspaceModule,
    DeveloperApiModule,
    ToolRegistryModule,
    StorageModule,
    SsrfModule,
    EntitlementModule,
    LedgerModule,
    BillingModule,
    AiModule,
    SeoModule,
    CmsBrandingModule,
  ],
  controllers: [HealthController, CronController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RateLimitMiddleware).forRoutes('*');
  }
}
