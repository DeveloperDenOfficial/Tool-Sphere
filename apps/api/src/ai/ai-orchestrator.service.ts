import { Injectable, NotFoundException } from '@nestjs/common';
import { getAiToolBySlug } from '@toolsphere/tools';
import { randomUUID } from 'node:crypto';
import { LedgerService } from '../ledger/ledger.service.js';
import { AiProvider } from './ai.provider.js';

@Injectable()
export class AiOrchestratorService {
  constructor(
    private readonly aiProvider: AiProvider,
    private readonly ledger: LedgerService,
  ) {}

  async runAiTool(params: {
    readonly toolSlug: string;
    readonly prompt: string;
    readonly workspaceId?: string;
    readonly idempotencyKey?: string;
  }): Promise<{
    readonly toolSlug: string;
    readonly model: string;
    readonly output: unknown;
    readonly creditCost: number;
    readonly totalTokens: number;
  }> {
    const spec = getAiToolBySlug(params.toolSlug);
    if (!spec) {
      throw new NotFoundException(`AI tool '${params.toolSlug}' not found`);
    }

    const opKey = params.idempotencyKey ?? randomUUID();
    const shouldMeter = Boolean(params.workspaceId) && spec.creditCost > 0;

    if (shouldMeter && params.workspaceId) {
      await this.ledger.reserveCredits(
        params.workspaceId,
        spec.creditCost,
        `ai:reserve:${opKey}`,
        spec.slug,
      );
    }

    try {
      const res = await this.aiProvider.generateStructuredJson({
        systemInstruction: spec.systemInstruction,
        prompt: params.prompt,
      });

      const parsedOutput: unknown = JSON.parse(res.jsonText);

      if (shouldMeter && params.workspaceId) {
        await this.ledger.settleCredits(
          params.workspaceId,
          spec.creditCost,
          `ai:settle:${opKey}`,
          spec.slug,
        );
      }

      return {
        toolSlug: spec.slug,
        model: res.model,
        output: parsedOutput,
        creditCost: spec.creditCost,
        totalTokens: res.totalTokens,
      };
    } catch (err) {
      if (shouldMeter && params.workspaceId) {
        await this.ledger
          .releaseCredits(params.workspaceId, spec.creditCost, `ai:release:${opKey}`, spec.slug)
          .catch(() => undefined);
      }
      throw err;
    }
  }
}
