import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { AuditService } from '../audit/audit.service.js';
import {
  AdminAuthGuard,
  type AuthenticatedRequest,
  RequirePermissions,
  RequireRoles,
} from '../identity/auth.guard.js';
import { AiProvider } from './ai.provider.js';

const SandboxTestSchema = z.object({
  prompt: z.string().trim().min(2).max(4000),
  model: z.string().trim().min(3).max(80).optional(),
  systemPreamble: z.string().trim().max(2000).optional(),
});

@Controller('admin/settings/ai-governance')
@UseGuards(AdminAuthGuard)
export class AiSandboxController {
  constructor(
    private readonly aiProvider: AiProvider,
    private readonly settings: SystemSettingsService,
    private readonly audit: AuditService,
  ) {}

  @Post('test')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  @HttpCode(HttpStatus.OK)
  async runSandboxTest(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = SandboxTestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const gov = await this.settings.getAiGovernance();
    const model = parsed.data.model ?? gov.draft.defaultModel;
    const systemInstruction =
      parsed.data.systemPreamble ?? gov.draft.systemPreamble;

    const t0 = Date.now();
    const res = await this.aiProvider.generateStructuredJson({
      systemInstruction: `${systemInstruction}\n\nReturn valid JSON.`,
      prompt: parsed.data.prompt,
      model,
    });
    const latencyMs = Date.now() - t0;

    await this.audit.record({
      actorId: req.principal!.userId,
      action: 'settings.ai_gov_sandbox_tested',
      entityType: 'system_settings',
      entityId: '__ai_governance__',
      metadata: { model: res.model, totalTokens: res.totalTokens, latencyMs },
      ...(req.ip ? { ipAddress: req.ip } : {}),
    });

    return {
      model: res.model,
      output: res.jsonText,
      totalTokens: res.totalTokens,
      latencyMs,
    };
  }
}
