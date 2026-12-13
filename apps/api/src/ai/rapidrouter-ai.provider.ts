import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { AiProvider, type AiGenerateRequest, type AiGenerateResponse } from './ai.provider.js';

export const DEFAULT_RAPIDROUTER_MODEL = 'google/gemma-4-31b-it:free';

function stripJsonFences(raw: string): string {
  const unfenced = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (unfenced.startsWith('{') && unfenced.endsWith('}')) return unfenced;
  const firstBrace = unfenced.indexOf('{');
  const lastBrace = unfenced.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return unfenced.slice(firstBrace, lastBrace + 1);
  }
  return unfenced;
}

@Injectable()
export class RapidRouterAiProvider extends AiProvider {
  readonly providerName = 'rapidrouter';
  private readonly defaultModel: string;

  constructor(private readonly settings: SystemSettingsService) {
    super();
    this.defaultModel = process.env.RAPIDROUTER_MODEL?.trim() || DEFAULT_RAPIDROUTER_MODEL;
  }

  async hasApiKey(): Promise<boolean> {
    const key = await this.settings.getDecryptedSecret('RAPIDROUTER_API_KEY');
    return Boolean(key && key !== 'pending');
  }

  async generateStructuredJson(req: AiGenerateRequest): Promise<AiGenerateResponse> {
    const apiKey = await this.settings.getDecryptedSecret('RAPIDROUTER_API_KEY');
    if (!apiKey || apiKey === 'pending') {
      throw new ServiceUnavailableException(
        'RapidRouter AI provider is not configured (RAPIDROUTER_API_KEY missing).',
      );
    }

    const model =
      req.model?.trim() && req.model !== 'gemini-default'
        ? req.model.trim()
        : this.defaultModel;
    const timeoutMs =
      req.timeoutMs && Number.isFinite(req.timeoutMs)
        ? Math.min(Math.max(req.timeoutMs, 3000), 60000)
        : 30000;

    const systemContent = [
      req.systemInstruction.trim(),
      'IMPORTANT: Respond ONLY with a valid JSON object matching the requested output format. Do not include commentary outside the JSON.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const res = await fetch('https://rapidrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model,
        temperature: typeof req.temperature === 'number' ? req.temperature : 0.3,
        ...(typeof req.maxTokens === 'number' && req.maxTokens > 0
          ? { max_tokens: Math.min(req.maxTokens, 8192) }
          : {}),
        messages: [
          { role: 'system', content: systemContent },
          { role: 'user', content: req.prompt },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const snippet = errBody.replace(/\s+/g, ' ').trim().slice(0, 180);
      throw new ServiceUnavailableException(
        `RapidRouter HTTP ${res.status}${snippet ? `: ${snippet}` : ''}`,
      );
    }

    const data = (await res.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { total_tokens?: number };
    };
    const rawContent = data?.choices?.[0]?.message?.content?.trim();
    if (!rawContent) {
      throw new ServiceUnavailableException('RapidRouter returned an empty response.');
    }

    return {
      model: data.model?.trim() || model,
      jsonText: stripJsonFences(rawContent),
      totalTokens: data.usage?.total_tokens ?? 0,
    };
  }
}
