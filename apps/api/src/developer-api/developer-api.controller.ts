import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, type AuthenticatedRequest } from '../identity/auth.guard.js';
import { DeveloperApiService } from './developer-api.service.js';

const CreateApiKeySchema = z.object({
  name: z.string().trim().min(2).max(80),
  scopes: z.array(z.enum(['tools:read', 'tools:execute', 'workspace:read'])).min(1),
});

const RegisterWebhookSchema = z.object({
  url: z.string().url().max(2048),
  events: z.array(z.enum(['execution.completed', 'execution.failed'])).min(1),
});

@Controller('developer')
@UseGuards(AuthGuard)
export class DeveloperApiController {
  constructor(private readonly devApi: DeveloperApiService) {}

  @Get('keys')
  async listKeys(@Req() req: AuthenticatedRequest) {
    const keys = await this.devApi.listApiKeys(req.principal!.personalWorkspaceId);
    return { keys };
  }

  @Post('keys')
  async createKey(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = CreateApiKeySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.devApi.createApiKey(
      req.principal!.personalWorkspaceId,
      parsed.data.name,
      parsed.data.scopes,
    );
  }

  @Delete('keys/:id')
  async revokeKey(@Req() req: AuthenticatedRequest, @Param('id') keyId: string) {
    return this.devApi.revokeApiKey(req.principal!.personalWorkspaceId, keyId);
  }

  @Get('webhooks')
  async listWebhooks(@Req() req: AuthenticatedRequest) {
    const webhooks = await this.devApi.listWebhooks(req.principal!.personalWorkspaceId);
    return { webhooks };
  }

  @Post('webhooks')
  async registerWebhook(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = RegisterWebhookSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.devApi.registerWebhook(
      req.principal!.personalWorkspaceId,
      parsed.data.url,
      parsed.data.events,
    );
  }
}
