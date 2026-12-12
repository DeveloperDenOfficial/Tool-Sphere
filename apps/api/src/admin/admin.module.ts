import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import {
  AdminHomepageHeroController,
  PublicHomepageHeroController,
} from './homepage-hero.controller.js';
import { HomepageHeroService } from './homepage-hero.service.js';

@Module({
  controllers: [
    AdminController,
    AdminHomepageHeroController,
    PublicHomepageHeroController,
  ],
  providers: [AdminService, HomepageHeroService],
})
export class AdminModule {}
