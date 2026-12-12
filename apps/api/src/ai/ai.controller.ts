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
import { AuthGuard, type AuthenticatedRequest } from '../identity/auth.guard.js';
import { AiOrchestratorService } from './ai-orchestrator.service.js';

const RunAiToolSchema = z.object({
  toolSlug: z.string().min(2).max(120),
  prompt: z.string().trim().min(2).max(16000),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

@Controller('tools/ai')
export class AiController {
  constructor(private readonly orchestrator: AiOrchestratorService) {}

  @Post('run')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  async run(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = RunAiToolSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    return this.orchestrator.runAiTool({
      toolSlug: parsed.data.toolSlug,
      prompt: parsed.data.prompt,
      workspaceId: req.principal!.personalWorkspaceId,
      ...(parsed.data.idempotencyKey ? { idempotencyKey: parsed.data.idempotencyKey } : {}),
    });
  }
}
