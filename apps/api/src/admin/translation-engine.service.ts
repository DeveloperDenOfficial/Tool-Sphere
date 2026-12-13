import { randomUUID } from 'node:crypto';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { SystemSettingsService } from './system-settings.service.js';
import {
  MASTER_EN_TEMPLATE,
  STARTER_PACKS,
  findWorldLanguage,
} from './i18n-master.js';

export type TranslationProviderId =
  | 'free_auto'
  | 'rapidrouter'
  | 'gemini'
  | 'deepl'
  | 'google_cloud';

export interface TranslationProvidersConfig {
  freeAutoFlowEnabled: boolean;
  rapidRouterEnabled: boolean;
  geminiEnabled: boolean;
  deeplEnabled: boolean;
  googleCloudEnabled: boolean;
}

export interface TranslationSyncJob {
  jobId: string;
  status: 'running' | 'completed' | 'failed';
  codes: string[];
  onlyMissing: boolean;
  currentBatch: number;
  totalBatches: number;
  translatedTotal: number;
  failedTotal: number;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
}

export const TRANSLATION_PROVIDERS_KEY = 'TRANSLATION_PROVIDERS_CONFIG';
export const I18N_DAILY_SYNC_KEY = 'I18N_DAILY_SYNC_ENABLED';

const DEFAULT_PROVIDERS_CONFIG: TranslationProvidersConfig = {
  freeAutoFlowEnabled: true,
  rapidRouterEnabled: true,
  geminiEnabled: false,
  deeplEnabled: false,
  googleCloudEnabled: false,
};

@Injectable()
export class TranslationEngineService {
  private readonly logger = new Logger(TranslationEngineService.name);
  private readonly jobs = new Map<string, TranslationSyncJob>();
  private readonly liveCache = new Map<string, Record<string, string>>();
  private readonly cooldownUntil = new Map<string, number>();
  private edgeAuthCache: { token: string; expiresAt: number } | null = null;
  private lastEdgeDiagnostic = '';

  private isCoolingDown(name: string): boolean {
    const until = this.cooldownUntil.get(name);
    if (!until) return false;
    if (Date.now() >= until) {
      this.cooldownUntil.delete(name);
      return false;
    }
    return true;
  }

  private setCooldown(name: string, statusCode: number): void {
    if (statusCode === 404 || statusCode === 429) {
      // RapidRouter uses a shorter 2-minute backoff; unofficial free endpoints cool down for 10 minutes
      const durationMs = name === 'rapidrouter' && statusCode === 429 ? 2 * 60 * 1000 : 10 * 60 * 1000;
      this.cooldownUntil.set(name, Date.now() + durationMs);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private parseMarkerBatch(raw: string, count: number): string[] | null {
    const out: string[] = [];
    for (let i = 0; i < count; i++) {
      const curMatch = new RegExp(`\\[\\[\\[\\s*${i}\\s*\\]\\]\\]`).exec(raw);
      if (!curMatch) return null;
      const startPos = curMatch.index + curMatch[0].length;
      let endPos = raw.length;
      if (i + 1 < count) {
        const nextMatch = new RegExp(`\\[\\[\\[\\s*${i + 1}\\s*\\]\\]\\]`).exec(raw.slice(startPos));
        if (!nextMatch) return null;
        endPos = startPos + nextMatch.index;
      }
      const piece = raw.slice(startPos, endPos).trim();
      if (!piece) return null;
      out.push(piece);
    }
    return out.length === count ? out : null;
  }

  private async translateBatchViaMarkers(
    maskedTexts: readonly string[],
    targetLang: string,
  ): Promise<string[] | null> {
    if (maskedTexts.length === 0) return [];
    const combined = maskedTexts.map((t, i) => `[[[${i}]]] ${t}`).join('\n');
    if (!this.isCoolingDown('clients5')) {
      try {
        const raw = await this.translateViaGoogleClients5(combined, targetLang);
        const parsed = this.parseMarkerBatch(raw, maskedTexts.length);
        if (parsed) return parsed;
      } catch (e) {
        const msg = e instanceof Error ? e.message : '';
        if (msg.includes('429')) this.setCooldown('clients5', 429);
        if (msg.includes('404')) this.setCooldown('clients5', 404);
      }
    }
    if (!this.isCoolingDown('gtx')) {
      try {
        const raw = await this.translateViaFreeGtx(combined, targetLang);
        const parsed = this.parseMarkerBatch(raw, maskedTexts.length);
        if (parsed) return parsed;
      } catch (e) {
        const msg = e instanceof Error ? e.message : '';
        if (msg.includes('429')) this.setCooldown('gtx', 429);
        if (msg.includes('404')) this.setCooldown('gtx', 404);
      }
    }
    return null;
  }

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly settings?: SystemSettingsService,
  ) {}

  maskProtectedTokens(text: string): { masked: string; tokens: string[] } {
    const tokens: string[] = [];
    const masked = text.replace(
      /(\{[a-zA-Z0-9_]+\}|Tool Sphere|PDF|JSON|CSV|XML|YAML|SQL|HTML|API|URL|SEO|2FA|OTP|JWT|SVG|PNG|JPEG|WebP)/g,
      (match) => {
        const idx = tokens.length;
        tokens.push(match);
        return `__TS${idx}__`;
      },
    );
    return { masked, tokens };
  }

  unmaskProtectedTokens(text: string, tokens: string[]): string {
    let out = text;
    for (let i = 0; i < tokens.length; i++) {
      out = out.replace(new RegExp(`__TS\\s*${i}\\s*__`, 'gi'), tokens[i]!);
    }
    return out;
  }

  private async getVaultKey(keyName: string): Promise<string | null> {
    if (this.settings) {
      const val = await this.settings.getDecryptedSecret(keyName).catch(() => null);
      if (val?.trim()) return val.trim();
    }
    return process.env[keyName]?.trim() || null;
  }

  async getProvidersConfig(): Promise<TranslationProvidersConfig> {
    const row = await this.prisma.systemVariable.findUnique({
      where: { key: TRANSLATION_PROVIDERS_KEY },
    });
    if (!row?.value) return { ...DEFAULT_PROVIDERS_CONFIG };
    try {
      const parsed = JSON.parse(row.value) as Partial<TranslationProvidersConfig>;
      return {
        freeAutoFlowEnabled: parsed.freeAutoFlowEnabled !== false,
        rapidRouterEnabled: parsed.rapidRouterEnabled !== false,
        geminiEnabled: Boolean(parsed.geminiEnabled),
        deeplEnabled: Boolean(parsed.deeplEnabled),
        googleCloudEnabled: Boolean(parsed.googleCloudEnabled),
      };
    } catch {
      return { ...DEFAULT_PROVIDERS_CONFIG };
    }
  }

  async updateProvidersConfig(
    patch: {
      freeAutoFlowEnabled?: boolean | undefined;
      rapidRouterEnabled?: boolean | undefined;
      geminiEnabled?: boolean | undefined;
      deeplEnabled?: boolean | undefined;
      googleCloudEnabled?: boolean | undefined;
    },
    actorId?: string | null,
  ) {
    const current = await this.getProvidersConfig();
    const next: TranslationProvidersConfig = {
      freeAutoFlowEnabled: patch.freeAutoFlowEnabled ?? current.freeAutoFlowEnabled,
      rapidRouterEnabled: patch.rapidRouterEnabled ?? current.rapidRouterEnabled,
      geminiEnabled: patch.geminiEnabled ?? current.geminiEnabled,
      deeplEnabled: patch.deeplEnabled ?? current.deeplEnabled,
      googleCloudEnabled: patch.googleCloudEnabled ?? current.googleCloudEnabled,
    };
    await this.prisma.systemVariable.upsert({
      where: { key: TRANSLATION_PROVIDERS_KEY },
      create: {
        key: TRANSLATION_PROVIDERS_KEY,
        value: JSON.stringify(next),
        valueType: 'JSON',
        category: 'I18N',
        description: 'Translation engine provider routing toggles',
        isPublic: false,
        updatedByAdmin: actorId ?? null,
      },
      update: {
        value: JSON.stringify(next),
        updatedByAdmin: actorId ?? null,
      },
    });
    return this.getProvidersStatus();
  }

  async getProvidersStatus() {
    const [cfg, rapidKey, geminiKey, deeplKey, googleKey] = await Promise.all([
      this.getProvidersConfig(),
      this.getVaultKey('RAPIDROUTER_API_KEY'),
      this.getVaultKey('GEMINI_API_KEY'),
      this.getVaultKey('DEEPL_API_KEY'),
      this.getVaultKey('GOOGLE_TRANSLATE_API_KEY'),
    ]);

    return {
      config: cfg,
      routingPolicy:
        '1st: Free Auto Flow (GTX / MyMemory) -> 2nd: Random fallback across enabled & configured APIs',
      providers: [
        {
          id: 'free_auto' as TranslationProviderId,
          name: 'Free Auto Flow (Edge / GTX / MyMemory)',
          vaultKeyName: null,
          enabled: cfg.freeAutoFlowEnabled,
          hasKey: true,
          activeForRouting: cfg.freeAutoFlowEnabled,
        },
        {
          id: 'rapidrouter' as TranslationProviderId,
          name: 'RapidRouter (gemma-4-31b-it:free)',
          vaultKeyName: 'RAPIDROUTER_API_KEY',
          enabled: cfg.rapidRouterEnabled,
          hasKey: Boolean(rapidKey),
          activeForRouting: cfg.rapidRouterEnabled && Boolean(rapidKey),
        },
        {
          id: 'gemini' as TranslationProviderId,
          name: 'Google Gemini API',
          vaultKeyName: 'GEMINI_API_KEY',
          enabled: cfg.geminiEnabled,
          hasKey: Boolean(geminiKey),
          activeForRouting: cfg.geminiEnabled && Boolean(geminiKey),
        },
        {
          id: 'deepl' as TranslationProviderId,
          name: 'DeepL API (Free / Pro)',
          vaultKeyName: 'DEEPL_API_KEY',
          enabled: cfg.deeplEnabled,
          hasKey: Boolean(deeplKey),
          activeForRouting: cfg.deeplEnabled && Boolean(deeplKey),
        },
        {
          id: 'google_cloud' as TranslationProviderId,
          name: 'Google Cloud Translate',
          vaultKeyName: 'GOOGLE_TRANSLATE_API_KEY',
          enabled: cfg.googleCloudEnabled,
          hasKey: Boolean(googleKey),
          activeForRouting: cfg.googleCloudEnabled && Boolean(googleKey),
        },
      ],
    };
  }

  async getDailySyncEnabled(): Promise<boolean> {
    const row = await this.prisma.systemVariable.findUnique({
      where: { key: I18N_DAILY_SYNC_KEY },
    });
    if (!row) return true;
    return row.value !== 'false';
  }

  async setDailySyncEnabled(enabled: boolean, actorId?: string | null): Promise<boolean> {
    await this.prisma.systemVariable.upsert({
      where: { key: I18N_DAILY_SYNC_KEY },
      create: {
        key: I18N_DAILY_SYNC_KEY,
        value: enabled ? 'true' : 'false',
        valueType: 'BOOLEAN',
        category: 'I18N',
        description: 'Auto-sync active language packs daily',
        isPublic: false,
        updatedByAdmin: actorId ?? null,
      },
      update: {
        value: enabled ? 'true' : 'false',
        updatedByAdmin: actorId ?? null,
      },
    });
    return enabled;
  }

  private mapEdgeLangCode(code: string): string {
    const lc = (code || 'en').toLowerCase().trim();
    if (lc === 'zh' || lc === 'zh-cn') return 'zh-Hans';
    if (lc === 'zh-tw' || lc === 'zh-hk') return 'zh-Hant';
    if (lc === 'tl' || lc === 'fil') return 'fil';
    if (lc === 'no' || lc === 'nb') return 'nb';
    if (lc === 'iw' || lc === 'he') return 'he';
    return lc.split('-')[0] ?? lc;
  }

  private async getEdgeFreeToken(): Promise<string | null> {
    if (this.edgeAuthCache && Date.now() < this.edgeAuthCache.expiresAt) {
      return this.edgeAuthCache.token;
    }
    try {
      const res = await fetch('https://edge.microsoft.com/translate/auth', {
        signal: AbortSignal.timeout(8000),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
        },
      });
      if (!res.ok) {
        this.lastEdgeDiagnostic = `Auth HTTP ${res.status}`;
        this.setCooldown('edge', res.status);
        return null;
      }
      const token = (await res.text()).trim();
      if (!token) {
        this.lastEdgeDiagnostic = 'Auth returned empty token';
        return null;
      }
      this.edgeAuthCache = { token, expiresAt: Date.now() + 6 * 60 * 1000 };
      return token;
    } catch (e) {
      this.lastEdgeDiagnostic = `Auth error: ${e instanceof Error ? e.message : 'timeout'}`;
      return null;
    }
  }

  private async translateBatchViaEdgePublic(
    texts: readonly string[],
    targetLang: string,
    retried = false,
  ): Promise<string[] | null> {
    if (texts.length === 0) return [];
    const token = await this.getEdgeFreeToken();
    if (!token) return null;
    const toLang = this.mapEdgeLangCode(targetLang);
    const url = `https://api-edge.cognitive.microsofttranslator.com/translate?from=en&to=${encodeURIComponent(toLang)}&api-version=3.0&includeSentenceLength=true`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
        },
        body: JSON.stringify(texts.map((Text) => ({ Text }))),
      });
      if (res.status === 401 && !retried) {
        this.edgeAuthCache = null;
        return this.translateBatchViaEdgePublic(texts, targetLang, true);
      }
      if (!res.ok) {
        this.lastEdgeDiagnostic = `Translate HTTP ${res.status}`;
        return null;
      }
      const data = (await res.json()) as Array<{ translations?: Array<{ text?: string }> }>;
      if (!Array.isArray(data) || data.length !== texts.length) {
        this.lastEdgeDiagnostic = 'Translate invalid response';
        return null;
      }
      return data.map((row) => String(row?.translations?.[0]?.text ?? '').trim());
    } catch (e) {
      this.lastEdgeDiagnostic = `Translate error: ${e instanceof Error ? e.message : 'timeout'}`;
      return null;
    }
  }

  private async translateViaGoogleClients5(text: string, targetLang: string): Promise<string> {
    const langCode = targetLang.toLowerCase() === 'zh' ? 'zh-CN' : targetLang;
    const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=${encodeURIComponent(langCode)}&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(9000),
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) throw new Error(`Clients5 HTTP ${res.status}`);
    const data = (await res.json()) as unknown;
    if (Array.isArray(data)) {
      const first = data[0];
      if (typeof first === 'string' && first.trim()) return first.trim();
      if (Array.isArray(first) && typeof first[0] === 'string' && first[0].trim()) {
        return first[0].trim();
      }
    }
    throw new Error('Clients5 returned empty translation');
  }

  private async translateViaFreeGtx(text: string, targetLang: string): Promise<string> {
    const langCode = targetLang.toLowerCase() === 'zh' ? 'zh-CN' : targetLang;
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(langCode)}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) throw new Error(`GTX HTTP ${res.status}`);
    const data = (await res.json()) as unknown[][];
    const parts = Array.isArray(data?.[0]) ? data[0] : [];
    const joined = parts
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('')
      .trim();
    if (!joined) throw new Error('GTX returned empty translation');
    return joined;
  }

  private async translateViaLingva(text: string, targetLang: string): Promise<string> {
    const langCode = targetLang.toLowerCase().split('-')[0] ?? targetLang;
    const mirrors = [
      'https://lingva.ml',
      'https://lingva.thedaviddelta.com',
      'https://translate.plausibility.cloud',
    ];
    for (const mirror of mirrors) {
      try {
        const url = `${mirror}/api/v1/en/${encodeURIComponent(langCode)}/${encodeURIComponent(text.slice(0, 600))}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
        if (!res.ok) continue;
        const data = (await res.json()) as { translation?: string };
        const tr = String(data?.translation ?? '').trim();
        if (tr) return tr;
      } catch {
        // try next mirror
      }
    }
    throw new Error('Lingva mirrors unavailable');
  }

  private async translateViaMyMemory(text: string, targetLang: string): Promise<string> {
    const langCode = targetLang.toLowerCase() === 'zh' ? 'zh-CN' : targetLang;
    const contactEmail = (process.env.SUPPORT_CONTACT_EMAIL || 'translations@toolsphere.app').trim();
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 480))}&langpair=en|${encodeURIComponent(langCode)}&de=${encodeURIComponent(contactEmail)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
    const data = (await res.json()) as { responseData?: { translatedText?: string } };
    const out = data?.responseData?.translatedText?.trim();
    if (!out) throw new Error('MyMemory returned empty translation');
    return out;
  }

  private stripJsonFences(raw: string): string {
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

  private async translateBatchViaRapidRouter(
    maskedMap: Record<string, string>,
    targetLang: string,
    apiKey: string,
  ): Promise<Record<string, string>> {
    const res = await fetch('https://rapidrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(60000),
      body: JSON.stringify({
        model: 'google/gemma-4-31b-it:free',
        temperature: 0.1,
        max_tokens: 1500,
        messages: [
          {
            role: 'system',
            content:
              'You are a concise UI translator. Translate every JSON string value from English into the requested target language code. Keep all JSON keys unchanged. Preserve any __TS0__, __TS1__ placeholders verbatim. Do not reason or explain—output ONLY the raw JSON object immediately.',
          },
          {
            role: 'user',
            content: `Target language: ${targetLang}\nJSON:\n${JSON.stringify(maskedMap)}`,
          },
        ],
      }),
    });
    if (!res.ok) {
      if (res.status === 429 || res.status === 404) this.setCooldown('rapidrouter', res.status);
      const errBody = await res.text().catch(() => '');
      const snippet = errBody.replace(/\s+/g, ' ').trim().slice(0, 140);
      throw new Error(`RapidRouter HTTP ${res.status}${snippet ? `: ${snippet}` : ''}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = data?.choices?.[0]?.message?.content?.trim();
    if (!rawContent) throw new Error('RapidRouter returned empty response');
    const cleaned = this.stripJsonFences(rawContent);
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const key of Object.keys(maskedMap)) {
      if (typeof parsed[key] === 'string' && parsed[key]!.trim()) {
        out[key] = parsed[key]!.trim();
      }
    }
    return out;
  }

  private async translateViaRapidRouter(
    text: string,
    targetLang: string,
    apiKey: string,
  ): Promise<string> {
    const map = await this.translateBatchViaRapidRouter({ t: text }, targetLang, apiKey);
    const out = map.t?.trim();
    if (!out) throw new Error('RapidRouter returned empty translation');
    return out;
  }

  private async translateViaGemini(text: string, targetLang: string, apiKey: string): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Translate the following UI label from English to language code "${targetLang}". Return ONLY the translated text without quotes or explanation. Keep any __TS0__ placeholders untouched.\n\n${text}`,
              },
            ],
          },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const out = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!out) throw new Error('Gemini returned empty translation');
    return out;
  }

  private async translateViaDeepL(text: string, targetLang: string, apiKey: string): Promise<string> {
    const host = apiKey.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
    const res = await fetch(`${host}/v2/translate`, {
      method: 'POST',
      headers: {
        Authorization: `DeepL-Auth-Key ${apiKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        text,
        source_lang: 'EN',
        target_lang: targetLang.toUpperCase(),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`DeepL HTTP ${res.status}`);
    const data = (await res.json()) as { translations?: Array<{ text?: string }> };
    const out = data?.translations?.[0]?.text?.trim();
    if (!out) throw new Error('DeepL returned empty translation');
    return out;
  }

  private async translateViaGoogleCloud(
    text: string,
    targetLang: string,
    apiKey: string,
  ): Promise<string> {
    const url = `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: text, source: 'en', target: targetLang, format: 'text' }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Google Cloud Translate HTTP ${res.status}`);
    const data = (await res.json()) as {
      data?: { translations?: Array<{ translatedText?: string }> };
    };
    const out = data?.data?.translations?.[0]?.translatedText?.trim();
    if (!out) throw new Error('Google Cloud Translate returned empty translation');
    return out;
  }

  async translateSingle(
    text: string,
    targetLang: string,
    preferredProvider?: TranslationProviderId | 'auto_chain',
  ): Promise<{ translated: string; providerUsed: TranslationProviderId }> {
    const { masked, tokens } = this.maskProtectedTokens(text);

    const tryProvider = async (id: TranslationProviderId): Promise<string> => {
      if (id === 'free_auto') {
        const errs: string[] = [];
        // 1. Microsoft Edge Public Translator (skipped if cooling down after 404/429)
        if (!this.isCoolingDown('edge')) {
          try {
            const edgeRes = await this.translateBatchViaEdgePublic([masked], targetLang);
            if (edgeRes?.[0]) return edgeRes[0];
            errs.push(`Edge: ${this.lastEdgeDiagnostic || 'empty'}`);
          } catch (e) {
            errs.push(`Edge: ${e instanceof Error ? e.message : 'failed'}`);
          }
        } else {
          errs.push('Edge: cooldown');
        }
        // 2. Google Clients5 (dict-chrome-ex)
        if (!this.isCoolingDown('clients5')) {
          try {
            return await this.translateViaGoogleClients5(masked, targetLang);
          } catch (e) {
            const msg = e instanceof Error ? e.message : 'Clients5 failed';
            if (msg.includes('429')) this.setCooldown('clients5', 429);
            if (msg.includes('404')) this.setCooldown('clients5', 404);
            errs.push(msg);
          }
        } else {
          errs.push('Clients5: cooldown');
        }
        // 3. Google GTX
        if (!this.isCoolingDown('gtx')) {
          try {
            return await this.translateViaFreeGtx(masked, targetLang);
          } catch (e) {
            const msg = e instanceof Error ? e.message : 'GTX failed';
            if (msg.includes('429')) this.setCooldown('gtx', 429);
            if (msg.includes('404')) this.setCooldown('gtx', 404);
            errs.push(msg);
          }
        } else {
          errs.push('GTX: cooldown');
        }
        // 4. Lingva public mirrors
        if (!this.isCoolingDown('lingva')) {
          try {
            return await this.translateViaLingva(masked, targetLang);
          } catch (e) {
            this.setCooldown('lingva', 429);
            errs.push(e instanceof Error ? e.message : 'Lingva failed');
          }
        } else {
          errs.push('Lingva: cooldown');
        }
        // 5. MyMemory with &de= contact email (10x higher quota)
        if (!this.isCoolingDown('mymemory')) {
          try {
            return await this.translateViaMyMemory(masked, targetLang);
          } catch (e) {
            const msg = e instanceof Error ? e.message : 'MyMemory failed';
            if (msg.includes('429')) this.setCooldown('mymemory', 429);
            errs.push(msg);
          }
        } else {
          errs.push('MyMemory: cooldown');
        }
        throw new Error(`Free Auto Flow failed (${errs.join(' | ')})`);
      }
      if (id === 'rapidrouter') {
        const key = await this.getVaultKey('RAPIDROUTER_API_KEY');
        if (!key) throw new Error('RAPIDROUTER_API_KEY is not configured in Vault');
        return await this.translateViaRapidRouter(masked, targetLang, key);
      }
      if (id === 'gemini') {
        const key = await this.getVaultKey('GEMINI_API_KEY');
        if (!key) throw new Error('GEMINI_API_KEY is not configured in Vault');
        return await this.translateViaGemini(masked, targetLang, key);
      }
      if (id === 'deepl') {
        const key = await this.getVaultKey('DEEPL_API_KEY');
        if (!key) throw new Error('DEEPL_API_KEY is not configured in Vault');
        return await this.translateViaDeepL(masked, targetLang, key);
      }
      const key = await this.getVaultKey('GOOGLE_TRANSLATE_API_KEY');
      if (!key) throw new Error('GOOGLE_TRANSLATE_API_KEY is not configured in Vault');
      return await this.translateViaGoogleCloud(masked, targetLang, key);
    };

    if (preferredProvider && preferredProvider !== 'auto_chain') {
      const raw = await tryProvider(preferredProvider);
      return { translated: this.unmaskProtectedTokens(raw, tokens), providerUsed: preferredProvider };
    }

    const cfg = await this.getProvidersConfig();
    let freeAutoErr: unknown = null;
    if (cfg.freeAutoFlowEnabled) {
      try {
        const raw = await tryProvider('free_auto');
        return { translated: this.unmaskProtectedTokens(raw, tokens), providerUsed: 'free_auto' };
      } catch (err) {
        freeAutoErr = err;
        this.logger.warn(
          `Free Auto Flow failed (${err instanceof Error ? err.message : String(err)}); checking fallbacks.`,
        );
      }
    }

    const fallbacks: TranslationProviderId[] = [];
    if (cfg.rapidRouterEnabled && !this.isCoolingDown('rapidrouter') && (await this.getVaultKey('RAPIDROUTER_API_KEY'))) {
      fallbacks.push('rapidrouter');
    }
    if (cfg.geminiEnabled && (await this.getVaultKey('GEMINI_API_KEY'))) fallbacks.push('gemini');
    if (cfg.deeplEnabled && (await this.getVaultKey('DEEPL_API_KEY'))) fallbacks.push('deepl');
    if (cfg.googleCloudEnabled && (await this.getVaultKey('GOOGLE_TRANSLATE_API_KEY'))) {
      fallbacks.push('google_cloud');
    }

    // Shuffle enabled fallbacks randomly (matching GCS routing policy)
    for (let i = fallbacks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fallbacks[i], fallbacks[j]] = [fallbacks[j]!, fallbacks[i]!];
    }

    let lastErr: unknown =
      freeAutoErr ?? new Error('No translation providers are enabled or configured.');
    for (const id of fallbacks) {
      try {
        const raw = await tryProvider(id);
        return { translated: this.unmaskProtectedTokens(raw, tokens), providerUsed: id };
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('All translation providers failed.');
  }

  private async hasAnyAvailableProvider(cfg: TranslationProvidersConfig): Promise<boolean> {
    if (cfg.freeAutoFlowEnabled) {
      if (
        !this.isCoolingDown('edge') ||
        !this.isCoolingDown('clients5') ||
        !this.isCoolingDown('gtx') ||
        !this.isCoolingDown('lingva') ||
        !this.isCoolingDown('mymemory')
      ) {
        return true;
      }
    }
    if (cfg.rapidRouterEnabled && !this.isCoolingDown('rapidrouter') && (await this.getVaultKey('RAPIDROUTER_API_KEY'))) {
      return true;
    }
    if (cfg.geminiEnabled && (await this.getVaultKey('GEMINI_API_KEY'))) return true;
    if (cfg.deeplEnabled && (await this.getVaultKey('DEEPL_API_KEY'))) return true;
    if (cfg.googleCloudEnabled && (await this.getVaultKey('GOOGLE_TRANSLATE_API_KEY'))) return true;
    return false;
  }

  private async loadLiveCache(lang: string): Promise<Record<string, string>> {
    const code = lang.toLowerCase();
    const mem = this.liveCache.get(code);
    if (mem) return mem;
    const key = `I18N_LIVE_CACHE_${code.toUpperCase().replace(/[^A-Z0-9_]/g, '_')}`;
    const row = await this.prisma.systemVariable.findUnique({ where: { key } }).catch(() => null);
    let parsed: Record<string, string> = {};
    if (row?.value) {
      try {
        const raw = JSON.parse(row.value) as unknown;
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
          parsed = raw as Record<string, string>;
        }
      } catch {
        parsed = {};
      }
    }
    this.liveCache.set(code, parsed);
    return parsed;
  }

  private async saveLiveCache(lang: string, cache: Record<string, string>): Promise<void> {
    const code = lang.toLowerCase();
    const entries = Object.entries(cache);
    const bounded = entries.length > 1500 ? Object.fromEntries(entries.slice(-1500)) : cache;
    this.liveCache.set(code, bounded);
    const key = `I18N_LIVE_CACHE_${code.toUpperCase().replace(/[^A-Z0-9_]/g, '_')}`;
    await this.prisma.systemVariable
      .upsert({
        where: { key },
        create: {
          key,
          value: JSON.stringify(bounded),
          valueType: 'JSON',
          category: 'I18N',
          description: `Cached live auto-translations for ${code}`,
          isPublic: false,
        },
        update: { value: JSON.stringify(bounded) },
      })
      .catch(() => undefined);
  }

  async translateLiveTexts(
    lang: string,
    rawTexts: readonly string[],
  ): Promise<{ lang: string; translations: Record<string, string> }> {
    const code = lang.trim().toLowerCase();
    if (!code || code === 'en') {
      return { lang: code || 'en', translations: {} };
    }
    const unique = Array.from(
      new Set(
        rawTexts
          .map((t) => (typeof t === 'string' ? t.trim() : ''))
          .filter((t) => t.length >= 2 && t.length <= 2500),
      ),
    ).slice(0, 80);
    if (unique.length === 0) return { lang: code, translations: {} };

    const cache = await this.loadLiveCache(code);
    const translations: Record<string, string> = {};
    const missing: string[] = [];

    for (const txt of unique) {
      if (cache[txt]) {
        translations[txt] = cache[txt]!;
      } else {
        missing.push(txt);
      }
    }

    if (missing.length > 0) {
      const cfg = await this.getProvidersConfig();
      let dirty = false;
      const remaining: string[] = [];

      // Try Edge native batch, then marker-batched Clients5/GTX (chunks of 25, throttled 600ms)
      if (cfg.freeAutoFlowEnabled) {
        for (let offset = 0; offset < missing.length; offset += 25) {
          const chunk = missing.slice(offset, offset + 25);
          const maskedChunk = chunk.map((t) => this.maskProtectedTokens(t));
          const maskedList = maskedChunk.map((m) => m.masked);
          let batchOut: string[] | null = null;
          if (!this.isCoolingDown('edge')) {
            batchOut = await this.translateBatchViaEdgePublic(maskedList, code);
          }
          if (!batchOut || !batchOut.some((v) => v && v.trim())) {
            batchOut = await this.translateBatchViaMarkers(maskedList, code);
          }
          for (let i = 0; i < chunk.length; i++) {
            const orig = chunk[i]!;
            const raw = batchOut?.[i];
            if (raw && raw.trim()) {
              const out = this.unmaskProtectedTokens(raw.trim(), maskedChunk[i]!.tokens);
              cache[orig] = out;
              translations[orig] = out;
              dirty = true;
            } else {
              remaining.push(orig);
            }
          }
          if (offset + 25 < missing.length) await this.sleep(600);
        }
      } else {
        remaining.push(...missing);
      }

      // Batch fallback via RapidRouter (chunks of 10, throttled 2000ms to avoid 429 & 499 timeouts)
      let stillRemaining: string[] = remaining;
      if (stillRemaining.length > 0 && cfg.rapidRouterEnabled && !this.isCoolingDown('rapidrouter')) {
        const rapidKey = await this.getVaultKey('RAPIDROUTER_API_KEY');
        if (rapidKey) {
          const nextRemaining: string[] = [];
          for (let offset = 0; offset < stillRemaining.length; offset += 10) {
            const chunk = stillRemaining.slice(offset, offset + 10);
            const maskedItems = chunk.map((t) => this.maskProtectedTokens(t));
            const maskedMap: Record<string, string> = {};
            maskedItems.forEach((m, i) => {
              maskedMap[String(i)] = m.masked;
            });
            try {
              const outMap = await this.translateBatchViaRapidRouter(maskedMap, code, rapidKey);
              for (let i = 0; i < chunk.length; i++) {
                const orig = chunk[i]!;
                const raw = outMap[String(i)];
                if (raw && raw.trim()) {
                  const out = this.unmaskProtectedTokens(raw.trim(), maskedItems[i]!.tokens);
                  cache[orig] = out;
                  translations[orig] = out;
                  dirty = true;
                } else {
                  nextRemaining.push(orig);
                }
              }
            } catch {
              nextRemaining.push(...chunk);
              if (this.isCoolingDown('rapidrouter')) {
                nextRemaining.push(...stillRemaining.slice(offset + 10));
                break;
              }
            }
            if (offset + 10 < stillRemaining.length) await this.sleep(2000);
          }
          stillRemaining = nextRemaining;
        }
      }

      // Single-item cascade for any untranslated items (only if a non-cooling-down provider exists)
      if (stillRemaining.length > 0 && (await this.hasAnyAvailableProvider(cfg))) {
        for (const orig of stillRemaining) {
          try {
            const { translated } = await this.translateSingle(orig, code, 'auto_chain');
            if (translated && translated.trim()) {
              cache[orig] = translated.trim();
              translations[orig] = translated.trim();
              dirty = true;
            }
          } catch {
            // leave untranslated rather than crashing the batch
          }
        }
      }

      if (dirty) {
        await this.saveLiveCache(code, cache);
      }
    }

    return { lang: code, translations };
  }

  async testProvider(provider: TranslationProviderId | 'auto_chain') {
    const start = Date.now();
    try {
      const sample = 'Search any tool';
      const { translated, providerUsed } = await this.translateSingle(sample, 'es', provider);
      return {
        ok: true,
        provider: providerUsed,
        latencyMs: Date.now() - start,
        sample: `${sample} -> ${translated}`,
      };
    } catch (err) {
      return {
        ok: false,
        provider,
        latencyMs: Date.now() - start,
        error:
          err instanceof Error
            ? `${err.message} (Built-in packs en/hi/ar/es/zh/fr work offline with 0 API calls; add GEMINI_API_KEY or DEEPL_API_KEY for reliable new-language sync.)`
            : 'Translation provider test failed.',
      };
    }
  }

  startSyncJob(params: {
    codes: string[];
    onlyMissing: boolean;
    masterEn?: Record<string, string> | undefined;
  }): { jobId: string } {
    const jobId = randomUUID();
    const cleanCodes = Array.from(
      new Set(params.codes.map((c) => c.trim().toLowerCase()).filter((c) => c && c !== 'en')),
    );
    const sourceMap = params.masterEn && Object.keys(params.masterEn).length > 0
      ? params.masterEn
      : MASTER_EN_TEMPLATE;

    const job: TranslationSyncJob = {
      jobId,
      status: 'running',
      codes: cleanCodes,
      onlyMissing: params.onlyMissing,
      currentBatch: 0,
      totalBatches: Math.max(1, cleanCodes.length),
      translatedTotal: 0,
      failedTotal: 0,
      error: null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
    };
    this.jobs.set(jobId, job);

    void this.runSyncJob(job, sourceMap);
    return { jobId };
  }

  getSyncJob(jobId: string): TranslationSyncJob | undefined {
    return this.jobs.get(jobId);
  }

  private async runSyncJob(job: TranslationSyncJob, sourceMap: Record<string, string>) {
    try {
      for (let i = 0; i < job.codes.length; i++) {
        const code = job.codes[i]!;
        job.currentBatch = i + 1;
        const meta = findWorldLanguage(code);
        const pack = await this.prisma.languagePack.upsert({
          where: { code },
          create: {
            code,
            name: meta?.name ?? code.toUpperCase(),
            nativeName: meta?.nativeName ?? code.toUpperCase(),
            direction: meta?.dir ?? 'ltr',
            isDefault: false,
            isEnabled: true,
          },
          update: {},
          include: { entries: true },
        });

        const existingMap = new Map<string, string>();
        const defaults = STARTER_PACKS[code] ?? {};
        for (const [k, v] of Object.entries(defaults)) existingMap.set(k, v);
        for (const e of pack.entries) existingMap.set(e.key, e.value);

        const pending: Array<{ key: string; enVal: string }> = [];
        for (const [key, enVal] of Object.entries(sourceMap)) {
          const cur = existingMap.get(key);
          if (job.onlyMissing && cur && cur.trim() && cur.trim() !== enVal.trim()) continue;
          pending.push({ key, enVal });
        }

        // Fast batch translation: Edge -> marker-batched Clients5/GTX -> RapidRouter JSON batch (chunks of 25, throttled 600ms)
        const cfg = await this.getProvidersConfig();
        let remaining: Array<{ key: string; enVal: string }> = [];
        if (cfg.freeAutoFlowEnabled && pending.length > 0) {
          for (let offset = 0; offset < pending.length; offset += 25) {
            const chunk = pending.slice(offset, offset + 25);
            const maskedChunk = chunk.map((c) => this.maskProtectedTokens(c.enVal));
            const maskedList = maskedChunk.map((m) => m.masked);
            let batchOut: string[] | null = null;
            if (!this.isCoolingDown('edge')) {
              batchOut = await this.translateBatchViaEdgePublic(maskedList, code);
            }
            if (!batchOut || !batchOut.some((v) => v && v.trim())) {
              batchOut = await this.translateBatchViaMarkers(maskedList, code);
            }
            for (let idx = 0; idx < chunk.length; idx++) {
              const item = chunk[idx]!;
              const raw = batchOut?.[idx];
              if (raw && raw.trim()) {
                const translated = this.unmaskProtectedTokens(raw.trim(), maskedChunk[idx]!.tokens);
                if (defaults[item.key]?.trim() !== translated.trim()) {
                  await this.prisma.translationEntry.upsert({
                    where: { packId_key: { packId: pack.id, key: item.key } },
                    create: { packId: pack.id, key: item.key, value: translated },
                    update: { value: translated },
                  });
                }
                job.translatedTotal++;
              } else {
                remaining.push(item);
              }
            }
            if (offset + 25 < pending.length) await this.sleep(600);
          }
        } else {
          remaining.push(...pending);
        }

        // Batch translation via RapidRouter (chunks of 10 keys, throttled 2000ms to prevent 429 & 499 timeouts)
        if (remaining.length > 0 && cfg.rapidRouterEnabled && !this.isCoolingDown('rapidrouter')) {
          const rapidKey = await this.getVaultKey('RAPIDROUTER_API_KEY');
          if (rapidKey) {
            const nextRemaining: Array<{ key: string; enVal: string }> = [];
            for (let offset = 0; offset < remaining.length; offset += 10) {
              const chunk = remaining.slice(offset, offset + 10);
              const maskedItems = chunk.map((c) => this.maskProtectedTokens(c.enVal));
              const maskedMap: Record<string, string> = {};
              chunk.forEach((item, idx) => {
                maskedMap[item.key] = maskedItems[idx]!.masked;
              });
              try {
                const outMap = await this.translateBatchViaRapidRouter(maskedMap, code, rapidKey);
                for (let idx = 0; idx < chunk.length; idx++) {
                  const item = chunk[idx]!;
                  const raw = outMap[item.key];
                  if (raw && raw.trim()) {
                    const translated = this.unmaskProtectedTokens(raw.trim(), maskedItems[idx]!.tokens);
                    if (defaults[item.key]?.trim() !== translated.trim()) {
                      await this.prisma.translationEntry.upsert({
                        where: { packId_key: { packId: pack.id, key: item.key } },
                        create: { packId: pack.id, key: item.key, value: translated },
                        update: { value: translated },
                      });
                    }
                    job.translatedTotal++;
                  } else {
                    nextRemaining.push(item);
                  }
                }
              } catch (err) {
                job.error = err instanceof Error ? err.message : 'RapidRouter batch translation failed.';
                nextRemaining.push(...chunk);
                if (this.isCoolingDown('rapidrouter')) {
                  nextRemaining.push(...remaining.slice(offset + 10));
                  break;
                }
              }
              if (offset + 10 < remaining.length) await this.sleep(2000);
            }
            remaining = nextRemaining;
          }
        }

        // Fallback single-item chain only if a non-cooling-down provider is available
        if (remaining.length > 0) {
          const canRetry = await this.hasAnyAvailableProvider(cfg);
          if (!canRetry) {
            job.failedTotal += remaining.length;
            if (!job.error) {
              job.error =
                'All enabled translation providers are unavailable or cooling down. Configure RapidRouter, Gemini, or DeepL API key in Vault.';
            }
          } else {
            for (const { key, enVal } of remaining) {
              try {
                const { translated } = await this.translateSingle(enVal, code, 'auto_chain');
                if (defaults[key]?.trim() === translated.trim()) continue;
                await this.prisma.translationEntry.upsert({
                  where: { packId_key: { packId: pack.id, key } },
                  create: { packId: pack.id, key, value: translated },
                  update: { value: translated },
                });
                job.translatedTotal++;
              } catch (err) {
                job.failedTotal++;
                if (!job.error) {
                  job.error = err instanceof Error ? err.message : 'Translation failed.';
                }
              }
            }
          }
        }
      }
      job.status = 'completed';
    } catch (err) {
      job.status = 'failed';
      job.error = err instanceof Error ? err.message : 'Sync job failed.';
    } finally {
      job.finishedAt = new Date().toISOString();
    }
  }
}
