export interface AiGenerateRequest {
  readonly systemInstruction: string;
  readonly prompt: string;
  readonly model?: string | undefined;
  readonly temperature?: number | undefined;
  readonly maxTokens?: number | undefined;
  readonly timeoutMs?: number | undefined;
}

export interface AiGenerateResponse {
  readonly model: string;
  readonly jsonText: string;
  readonly totalTokens: number;
}

export abstract class AiProvider {
  abstract readonly providerName: string;
  abstract generateStructuredJson(req: AiGenerateRequest): Promise<AiGenerateResponse>;
}
