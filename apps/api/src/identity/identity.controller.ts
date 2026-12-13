import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { LoginRequestSchema, RegisterRequestSchema, TotpVerifyRequestSchema } from '@toolsphere/contracts';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  ADMIN_SESSION_COOKIE,
  AdminAuthGuard,
  AllowUnverifiedMfa,
  AuthGuard,
  type AuthenticatedRequest,
  isAdminMfaBypassEnabled,
  WB_HINT_COOKIE,
  WEB_SESSION_COOKIE,
} from './auth.guard.js';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { IdentityService } from './identity.service.js';

const AdminLoginSchema = LoginRequestSchema.extend({
  totpCode: TotpVerifyRequestSchema.shape.code.optional().or(z.literal('')),
  recoveryCode: z.string().trim().min(6).max(32).optional().or(z.literal('')),
});

const AdminChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
});

const AdminUpdateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
});

const BootstrapAdminSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(12).max(128),
  displayName: z.string().trim().min(2).max(80),
  bootstrapSecret: z.string().min(16).max(256),
});

function resolveCookieDomain(req?: Request): string | undefined {
  const isProd = process.env.NODE_ENV === 'production';
  const configuredDomain = process.env.SESSION_COOKIE_DOMAIN?.trim();
  if (!isProd || !configuredDomain) return undefined;
  const cleanDom = configuredDomain.replace(/^\./, '').toLowerCase();
  const originHeader = req?.headers?.origin ?? req?.headers?.referer;
  if (originHeader) {
    try {
      const host = new URL(originHeader).hostname.toLowerCase();
      if (host !== cleanDom && !host.endsWith(`.${cleanDom}`)) {
        return undefined;
      }
    } catch {
      // ignore malformed origin header
    }
  }
  return configuredDomain;
}

function setWebAuthCookies(
  res: Response,
  rawToken: string,
  expiresAt: Date,
  displayName: string,
  req?: Request,
): void {
  const isProd = process.env.NODE_ENV === 'production';
  const domain = resolveCookieDomain(req);

  res.cookie(WEB_SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
    ...(domain ? { domain } : {}),
  });

  res.cookie(WB_HINT_COOKIE, JSON.stringify({ displayName }), {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 30,
    ...(domain ? { domain } : {}),
  });
}

function clearWebAuthCookies(res: Response, req?: Request): void {
  const isProd = process.env.NODE_ENV === 'production';
  const domain = resolveCookieDomain(req);
  const opts = {
    path: '/',
    secure: isProd,
    sameSite: 'lax' as const,
    ...(domain ? { domain } : {}),
  };
  res.clearCookie(WEB_SESSION_COOKIE, opts);
  res.clearCookie(WB_HINT_COOKIE, opts);
}

@Controller('auth')
export class IdentityController {
  constructor(
    private readonly identity: IdentityService,
    private readonly settings?: SystemSettingsService,
  ) {}

  @Get('config')
  async authConfig() {
    const turnstileSecret =
      (await this.settings?.getDecryptedSecret('TURNSTILE_SECRET_KEY')) ??
      process.env.TURNSTILE_SECRET_KEY?.trim() ??
      null;
    const turnstileConfigured = Boolean(turnstileSecret);
    const turnstileSiteKey =
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ||
      process.env.TURNSTILE_SITE_KEY?.trim() ||
      (await this.settings?.getDecryptedSecret('TURNSTILE_SITE_KEY').catch(() => null))?.trim() ||
      null;
    return {
      turnstileRequired: turnstileConfigured,
      turnstileEnabled: turnstileConfigured && Boolean(turnstileSiteKey),
      turnstileSiteKey,
      adminMfaBypass: isAdminMfaBypassEnabled(),
    };
  }

  @Post('register')
  async register(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const parsed = RegisterRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const result = await this.identity.register(parsed.data, {
      ...(req.ip ? { ipAddress: req.ip } : {}),
      ...(req.headers['user-agent'] ? { userAgent: req.headers['user-agent'] } : {}),
    });

    setWebAuthCookies(res, result.rawToken, result.expiresAt, result.user.displayName, req);
    return {
      user: result.user,
      mfaSetupRequired: process.env.ADMIN_BYPASS_MFA !== 'true',
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const parsed = LoginRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const result = await this.identity.login(parsed.data, {
      ...(req.ip ? { ipAddress: req.ip } : {}),
      ...(req.headers['user-agent'] ? { userAgent: req.headers['user-agent'] } : {}),
    });

    setWebAuthCookies(res, result.rawToken, result.expiresAt, result.user.displayName, req);
    return {
      user: result.user,
      mfaSetupRequired: process.env.ADMIN_BYPASS_MFA !== 'true',
    };
  }

  @Get('admin/bootstrap-status')
  async adminBootstrapStatus() {
    return this.identity.getAdminBootstrapStatus();
  }

  @Post('admin/bootstrap')
  @HttpCode(HttpStatus.CREATED)
  async adminBootstrap(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const parsed = BootstrapAdminSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const result = await this.identity.bootstrapMasterAdmin(parsed.data, {
      ...(req.ip ? { ipAddress: req.ip } : {}),
      ...(req.headers['user-agent'] ? { userAgent: req.headers['user-agent'] } : {}),
    });

    const isProd = process.env.NODE_ENV === 'production';
    res.cookie(ADMIN_SESSION_COOKIE, result.rawToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict',
      path: '/',
      expires: result.expiresAt,
    });

    return {
      user: result.user,
      mfaSetupRequired: process.env.ADMIN_BYPASS_MFA !== 'true',
    };
  }

  @Post('admin/login')
  @HttpCode(HttpStatus.OK)
  async adminLogin(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const parsed = AdminLoginSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const result = await this.identity.adminLogin(
      {
        ...parsed.data,
        ...(parsed.data.totpCode ? { totpCode: parsed.data.totpCode } : {}),
        ...(parsed.data.recoveryCode ? { recoveryCode: parsed.data.recoveryCode } : {}),
      },
      {
        ...(req.ip ? { ipAddress: req.ip } : {}),
        ...(req.headers['user-agent'] ? { userAgent: req.headers['user-agent'] } : {}),
      },
    );

    const isProd = process.env.NODE_ENV === 'production';
    res.cookie(ADMIN_SESSION_COOKIE, result.rawToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict',
      path: '/',
      expires: result.expiresAt,
    });

    return {
      user: result.user,
      mfaSetupRequired: !isAdminMfaBypassEnabled(),
    };
  }

  @Post('logout')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    if (req.principal) {
      await this.identity.logoutSession(req.principal.sessionId);
    }
    clearWebAuthCookies(res, req);
    return { ok: true };
  }

  @Post('logout-everywhere')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  async logoutEverywhere(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (req.principal) {
      await this.identity.logoutEverywhere(req.principal.userId);
    }
    clearWebAuthCookies(res, req);
    return { ok: true };
  }

  @Get('sessions')
  @UseGuards(AuthGuard)
  async sessions(@Req() req: AuthenticatedRequest) {
    const sessions = await this.identity.listActiveSessions(req.principal!.userId);
    return { sessions };
  }

  @Delete('sessions/:id')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  async revokeSession(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.identity.revokeSessionById(req.principal!.userId, id);
  }

  @Get('export')
  @UseGuards(AuthGuard)
  async exportAccount(@Req() req: AuthenticatedRequest) {
    return this.identity.exportAccountData(req.principal!.userId);
  }

  @Delete('account')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  async deleteAccount(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    await this.identity.deleteAccount(req.principal!.userId);
    clearWebAuthCookies(res, req);
    return { deleted: true };
  }

  @Get('admin/me')
  @UseGuards(AdminAuthGuard)
  @AllowUnverifiedMfa()
  adminMe(@Req() req: AuthenticatedRequest) {
    return { user: req.principal };
  }

  @Post('admin/profile')
  @UseGuards(AdminAuthGuard)
  @HttpCode(HttpStatus.OK)
  async updateAdminProfile(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = AdminUpdateProfileSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.identity.updateAdminProfile(req.principal!.userId, parsed.data.displayName);
  }

  @Post('admin/logout')
  @UseGuards(AdminAuthGuard)
  @AllowUnverifiedMfa()
  @HttpCode(HttpStatus.OK)
  async adminLogout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    if (req.principal) {
      await this.identity.logoutSession(req.principal.sessionId);
    }
    res.clearCookie(ADMIN_SESSION_COOKIE, { path: '/' });
    return { ok: true };
  }

  @Post('admin/mfa/enroll')
  @UseGuards(AdminAuthGuard)
  @AllowUnverifiedMfa()
  async adminMfaEnroll(@Req() req: AuthenticatedRequest) {
    return this.identity.enrollTotp(req.principal!.userId);
  }

  @Post('admin/mfa/verify')
  @UseGuards(AdminAuthGuard)
  @AllowUnverifiedMfa()
  @HttpCode(HttpStatus.OK)
  async adminMfaVerify(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = TotpVerifyRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.identity.verifyAndActivateTotp(
      req.principal!.userId,
      parsed.data.code,
      req.principal!.sessionId,
    );
  }

  @Post('admin/mfa/recovery-codes')
  @UseGuards(AdminAuthGuard)
  @HttpCode(HttpStatus.OK)
  async adminRegenerateRecoveryCodes(@Req() req: AuthenticatedRequest) {
    return this.identity.regenerateRecoveryCodes(req.principal!.userId);
  }

  @Post('admin/password')
  @UseGuards(AdminAuthGuard)
  @HttpCode(HttpStatus.OK)
  async adminChangePassword(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = AdminChangePasswordSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.identity.changeAdminPassword(
      req.principal!.userId,
      parsed.data.currentPassword,
      parsed.data.newPassword,
      req.principal!.sessionId,
    );
  }

  @Get('admin/sessions')
  @UseGuards(AdminAuthGuard)
  async listAdminSessions(@Req() req: AuthenticatedRequest) {
    const sessions = await this.identity.listActiveSessions(req.principal!.userId);
    return { sessions, currentSessionId: req.principal!.sessionId };
  }

  @Delete('admin/sessions/:id')
  @UseGuards(AdminAuthGuard)
  async revokeAdminSession(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.identity.revokeSessionById(req.principal!.userId, id);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@Req() req: AuthenticatedRequest) {
    return { user: req.principal };
  }
}
