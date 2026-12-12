import { Global, Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import {
  AdminHomepageHeroController,
  PublicHomepageHeroController,
} from './homepage-hero.controller.js';
import { HomepageHeroService } from './homepage-hero.service.js';
import { SystemSettingsController } from './system-settings.controller.js';
import { SystemSettingsService } from './system-settings.service.js';

@Global()
@Module({
  controllers: [
    AdminController,
    AdminHomepageHeroController,
    PublicHomepageHeroController,
    SystemSettingsController,
  ],
  providers: [AdminService, HomepageHeroService, SystemSettingsService],
  exports: [SystemSettingsService],
})
export class AdminModule {}
