import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import {
  AdminAuthGuard,
  type AuthenticatedRequest,
  RequirePermissions,
  RequireRoles,
} from '../identity/auth.guard.js';
import {
  BrandingConfigSchema,
  PlatformVariablesSchema,
  SeoConfigSchema,
  SystemSettingsService,
} from './system-settings.service.js';

const SetVaultKeySchema = z.object({
  value: z.string().max(4096),
});

@Controller('admin/settings')
@UseGuards(AdminAuthGuard)
export class SystemSettingsController {
  constructor(private readonly settings: SystemSettingsService) {}

  @Get('variables')
  @RequirePermissions('view')
  getVariables() {
    return this.settings.getVariables();
  }

  @Put('variables')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  updateVariables(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = PlatformVariablesSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateVariables(parsed.data, req.principal!.userId, req.ip);
  }

  @Get('vault')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  listVault() {
    return this.settings.listVaultKeys();
  }

  @Put('vault/:key')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  setVaultKey(
    @Param('key') key: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = SetVaultKeySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.setVaultKey(key, parsed.data.value, req.principal!.userId, req.ip);
  }

  @Delete('vault/:key')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  clearVaultKey(@Param('key') key: string, @Req() req: AuthenticatedRequest) {
    return this.settings.setVaultKey(key, null, req.principal!.userId, req.ip);
  }

  @Get('seo')
  @RequirePermissions('view')
  getSeoConfig() {
    return this.settings.getSeoConfig();
  }

  @Put('seo')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  updateSeoConfig(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = SeoConfigSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateSeoConfig(parsed.data, req.principal!.userId, req.ip);
  }

  @Get('branding')
  @RequirePermissions('view')
  getBrandingConfig() {
    return this.settings.getBrandingConfig();
  }

  @Put('branding')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  updateBrandingConfig(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = BrandingConfigSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateBrandingConfig(parsed.data, req.principal!.userId, req.ip);
  }
}
