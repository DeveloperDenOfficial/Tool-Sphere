export interface AiGenerateRequest {
  readonly systemInstruction: string;
  readonly prompt: string;
  readonly model?: string | undefined;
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
