import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Optional,
  Post,
  Put,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import {
  AdminAuthGuard,
  type AuthenticatedRequest,
  RequirePermissions,
  RequireRoles,
} from '../identity/auth.guard.js';
import { CloudinaryStorageService } from '../storage/cloudinary-storage.service.js';
import { StorageProvider } from '../storage/storage.provider.js';
import { CmsBrandingService, SiteBrandingInputSchema } from './cms-branding.service.js';

const BRANDING_MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
};

const BrandingUploadUrlSchema = z.object({
  slot: z.enum([
    'logoLight',
    'logoDark',
    'favicon',
    'ogBanner',
    'pwaIcon512',
    'pwaIcon192',
    'pwaIcon180',
    'authLogin',
    'authRegister',
  ]),
  contentType: z.string().trim().min(3).max(80),
  sizeBytes: z.number().int().min(1).max(5 * 1024 * 1024),
});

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
  constructor(
    private readonly branding: CmsBrandingService,
    @Optional() private readonly storage?: StorageProvider,
    @Optional() private readonly cloudinary?: CloudinaryStorageService,
  ) {}

  @Get()
  @RequirePermissions('view')
  getAdminBranding() {
    return this.branding.getAdminBranding();
  }

  @Post('upload-url')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  async createUploadUrl(@Body() body: unknown) {
    const parsed = BrandingUploadUrlSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
    const ext = BRANDING_MIME_EXT[parsed.data.contentType.toLowerCase()];
    if (!ext) {
      throw new BadRequestException(
        'Unsupported image type. Allowed: PNG, JPEG, WebP, SVG, ICO.',
      );
    }
    const key = `branding/${parsed.data.slot}-${randomUUID()}.${ext}`;

    // Route dynamically to Cloudinary when selected in FILE_STORAGE_POLICY
    if (this.cloudinary) {
      const policy = await this.cloudinary.getActiveTarget();
      if (policy.target === 'CLOUDINARY') {
        try {
          const signed = await this.cloudinary.createSignedUpload({
            key,
            resourceType: 'image',
          });
          return {
            provider: 'CLOUDINARY' as const,
            uploadUrl: signed.uploadUrl,
            fields: signed.fields,
            key: signed.publicId,
            publicUrl: '',
          };
        } catch (err) {
          throw new ServiceUnavailableException(
            err instanceof Error ? err.message : 'Cloudinary signed upload failed.',
          );
        }
      }
    }

    if (!this.storage) {
      throw new ServiceUnavailableException('Storage provider is not available.');
    }
    const publicBase = (
      process.env.R2_PUBLIC_URL?.trim() ||
      process.env.NEXT_PUBLIC_ASSET_ORIGIN?.trim() ||
      ''
    ).replace(/\/$/, '');
    if (!publicBase) {
      throw new ServiceUnavailableException(
        'R2_PUBLIC_URL is not configured. Set R2_PUBLIC_URL on the API service, or switch Storage Target to Cloudinary.',
      );
    }
    let uploadUrl: string;
    try {
      uploadUrl = await this.storage.createSignedUploadUrl({
        key,
        contentType: parsed.data.contentType,
        maxBytes: parsed.data.sizeBytes,
        expiresInSeconds: 300,
      });
    } catch (err) {
      throw new ServiceUnavailableException(
        err instanceof Error ? err.message : 'Cloudflare R2 upload URL generation failed.',
      );
    }
    return {
      provider: 'S3_R2' as const,
      uploadUrl,
      publicUrl: `${publicBase}/${key}`,
      key,
    };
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
