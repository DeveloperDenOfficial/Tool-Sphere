import { Global, Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { AiGovernanceController } from './ai-governance.controller.js';
import {
  AdminHomepageHeroController,
  PublicHomepageHeroController,
} from './homepage-hero.controller.js';
import { HomepageHeroService } from './homepage-hero.service.js';
import { LanguagesAdminController, LanguagesPublicController } from './languages.controller.js';
import { MonitoringConfigController } from './monitoring-config.controller.js';
import { SystemSettingsController } from './system-settings.controller.js';
import { TranslationEngineService } from './translation-engine.service.js';
import { VaultSettingsController } from './vault-settings.controller.js';
import { SystemSettingsService } from './system-settings.service.js';

@Global()
@Module({
  imports: [IdentityModule],
  controllers: [
    AdminController,
    AiGovernanceController,
    AdminHomepageHeroController,
    PublicHomepageHeroController,
    LanguagesAdminController,
    LanguagesPublicController,
    MonitoringConfigController,
    SystemSettingsController,
    VaultSettingsController,
  ],
  providers: [AdminService, HomepageHeroService, SystemSettingsService, TranslationEngineService],
  exports: [SystemSettingsService],
})
export class AdminModule {}
