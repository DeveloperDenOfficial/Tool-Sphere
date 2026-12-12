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
import { AdminAuthGuard, type AuthenticatedRequest } from '../identity/auth.guard.js';
import { CmsBrandingService, SiteBrandingInputSchema } from './cms-branding.service.js';

@Controller('admin/cms/site-branding')
@UseGuards(AdminAuthGuard)
export class CmsBrandingAdminController {
  constructor(private readonly branding: CmsBrandingService) {}

  @Get()
  getAdminBranding() {
    return this.branding.getAdminBranding();
  }

  @Put('draft')
  saveDraft(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = SiteBrandingInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
    return this.branding.saveDraft(parsed.data, req.principal?.userId);
  }

  @Post('draft/discard')
  discardDraft(@Req() req: AuthenticatedRequest) {
    return this.branding.discardDraft(req.principal?.userId);
  }

  @Put()
  publish(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = SiteBrandingInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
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
