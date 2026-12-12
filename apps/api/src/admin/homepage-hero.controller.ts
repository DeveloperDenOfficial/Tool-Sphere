import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AdminAuthGuard,
  type AuthenticatedRequest,
  RequirePermissions,
  RequireRoles,
} from '../identity/auth.guard.js';
import { HomepageHeroConfigSchema, HomepageHeroService } from './homepage-hero.service.js';

@Controller('public/homepage-hero')
export class PublicHomepageHeroController {
  constructor(private readonly hero: HomepageHeroService) {}

  @Get()
  getHero() {
    return this.hero.getPublicHero();
  }
}

@Controller('admin/homepage-hero')
@UseGuards(AdminAuthGuard)
export class AdminHomepageHeroController {
  constructor(private readonly hero: HomepageHeroService) {}

  @Get()
  @RequirePermissions('view')
  getAdminHero() {
    return this.hero.getAdminHero();
  }

  @Put('draft')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  saveDraft(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = HomepageHeroConfigSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.hero.saveDraft(parsed.data, req.principal!.userId, req.ip);
  }

  @Post('publish')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('publish')
  publish(@Req() req: AuthenticatedRequest) {
    return this.hero.publish(req.principal!.userId, req.ip);
  }

  @Post('revert')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('publish')
  revert(@Req() req: AuthenticatedRequest) {
    return this.hero.revert(req.principal!.userId, req.ip);
  }

  @Post('restore-defaults')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  restoreDefaults(@Req() req: AuthenticatedRequest) {
    return this.hero.restoreDefaults(req.principal!.userId, req.ip);
  }
}
