import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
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
import { CmsBrandingService, SiteBrandingInputSchema } from './cms-branding.service.js';

function assertScriptPrivilege(
  data: { headerScripts?: string | null | undefined; footerScripts?: string | null | undefined },
  req: AuthenticatedRequest,
): void {
  const hasScripts = Boolean(data.headerScripts?.trim() || data.footerScripts?.trim());
  if (!hasScripts) return;
  const role = req.principal?.roleCode;
  if (role !== 'SUPER_ADMIN') {
    throw new ForbiddenException(
      'Only SUPER_ADMIN may configure custom headerScripts or footerScripts.',
    );
  }
}

@Controller('admin/cms/site-branding')
@UseGuards(AdminAuthGuard)
export class CmsBrandingAdminController {
  constructor(private readonly branding: CmsBrandingService) {}

  @Get()
  @RequirePermissions('view')
  getAdminBranding() {
    return this.branding.getAdminBranding();
  }

  @Put('draft')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  saveDraft(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = SiteBrandingInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
    assertScriptPrivilege(parsed.data, req);
    return this.branding.saveDraft(parsed.data, req.principal?.userId);
  }

  @Post('draft/discard')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  discardDraft(@Req() req: AuthenticatedRequest) {
    return this.branding.discardDraft(req.principal?.userId);
  }

  @Put()
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('publish')
  publish(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = SiteBrandingInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
    assertScriptPrivilege(parsed.data, req);
    return this.branding.publish(parsed.data, req.principal?.userId);
  }
}

@Controller('cms')
export class CmsBrandingPublicController {
  constructor(private readonly branding: CmsBrandingService) {}

  @Get('site-branding')
  getPublicBranding() {
    return this.branding.getPublicBranding();
  }
}
