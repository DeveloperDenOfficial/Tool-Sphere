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
} from '../identity/auth.guard.js';
import {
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
  @RequirePermissions('configure')
  updateVariables(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = PlatformVariablesSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateVariables(parsed.data, req.principal!.userId, req.ip);
  }

  @Get('vault')
  @RequirePermissions('configure')
  listVault() {
    return this.settings.listVaultKeys();
  }

  @Put('vault/:key')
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
  @RequirePermissions('configure')
  updateSeoConfig(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = SeoConfigSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateSeoConfig(parsed.data, req.principal!.userId, req.ip);
  }
}
