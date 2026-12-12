import { GoogleGenAI } from '@google/genai';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { AiProvider, type AiGenerateRequest, type AiGenerateResponse } from './ai.provider.js';

@Injectable()
export class GeminiAiProvider extends AiProvider {
  readonly providerName = 'gemini';
  private readonly model: string;

  constructor(private readonly settings: SystemSettingsService) {
    super();
    this.model = process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';
  }

  async generateStructuredJson(req: AiGenerateRequest): Promise<AiGenerateResponse> {
    const apiKey = await this.settings.getDecryptedSecret('GEMINI_API_KEY');
    if (!apiKey || apiKey === 'pending') {
      throw new ServiceUnavailableException('AI provider is not configured (GEMINI_API_KEY missing).');
    }

    const model = req.model?.trim() || this.model;
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: req.prompt,
      config: {
        systemInstruction: req.systemInstruction,
        responseMimeType: 'application/json',
      },
    });

    const jsonText = response.text ?? '{}';
    const totalTokens = response.usageMetadata?.totalTokenCount ?? 0;

    return {
      model,
      jsonText,
      totalTokens,
    };
  }
}
