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
  | 'gemini'
  | 'deepl'
  | 'google_cloud';

export interface TranslationProvidersConfig {
  freeAutoFlowEnabled: boolean;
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
  geminiEnabled: false,
  deeplEnabled: false,
  googleCloudEnabled: false,
};

@Injectable()
export class TranslationEngineService {
  private readonly logger = new Logger(TranslationEngineService.name);
  private readonly jobs = new Map<string, TranslationSyncJob>();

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
      geminiEnabled?: boolean | undefined;
      deeplEnabled?: boolean | undefined;
      googleCloudEnabled?: boolean | undefined;
    },
    actorId?: string | null,
  ) {
    const current = await this.getProvidersConfig();
    const next: TranslationProvidersConfig = {
      freeAutoFlowEnabled: patch.freeAutoFlowEnabled ?? current.freeAutoFlowEnabled,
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
    const [cfg, geminiKey, deeplKey, googleKey] = await Promise.all([
      this.getProvidersConfig(),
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

  private async translateViaFreeGtx(text: string, targetLang: string): Promise<string> {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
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

  private async translateViaMyMemory(text: string, targetLang: string): Promise<string> {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${encodeURIComponent(targetLang)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
    const data = (await res.json()) as { responseData?: { translatedText?: string } };
    const out = data?.responseData?.translatedText?.trim();
    if (!out) throw new Error('MyMemory returned empty translation');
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
        try {
          return await this.translateViaFreeGtx(masked, targetLang);
        } catch {
          return await this.translateViaMyMemory(masked, targetLang);
        }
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
    if (cfg.freeAutoFlowEnabled) {
      try {
        const raw = await tryProvider('free_auto');
        return { translated: this.unmaskProtectedTokens(raw, tokens), providerUsed: 'free_auto' };
      } catch (err) {
        this.logger.warn(
          `Free Auto Flow failed (${err instanceof Error ? err.message : String(err)}); checking fallbacks.`,
        );
      }
    }

    const fallbacks: TranslationProviderId[] = [];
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

    let lastErr: unknown = new Error('No translation providers are enabled or configured.');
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
        error: err instanceof Error ? err.message : 'Translation provider test failed.',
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

        for (const [key, enVal] of Object.entries(sourceMap)) {
          const cur = existingMap.get(key);
          if (job.onlyMissing && cur && cur.trim() && cur.trim() !== enVal.trim()) continue;
          try {
            const { translated } = await this.translateSingle(enVal, code, 'auto_chain');
            if (defaults[key]?.trim() === translated.trim()) continue;
            await this.prisma.translationEntry.upsert({
              where: { packId_key: { packId: pack.id, key } },
              create: { packId: pack.id, key, value: translated },
              update: { value: translated },
            });
            job.translatedTotal++;
          } catch {
            job.failedTotal++;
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
