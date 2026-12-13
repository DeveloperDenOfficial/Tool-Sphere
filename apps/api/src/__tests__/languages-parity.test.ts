import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import {
  LanguagesAdminController,
  LanguagesPublicController,
} from '../admin/languages.controller.js';
import {
  MASTER_EN_TEMPLATE,
  STARTER_PACKS,
  WORLD_LANGUAGES,
} from '../admin/i18n-master.js';
import { TranslationEngineService } from '../admin/translation-engine.service.js';
import { REQUIRE_PERMISSIONS_KEY, REQUIRE_ROLES_KEY } from '../identity/auth.guard.js';

function getRoles(method: string): string[] | undefined {
  const fn = (LanguagesAdminController.prototype as unknown as Record<string, object>)[method];
  return Reflect.getMetadata(REQUIRE_ROLES_KEY, fn!) as string[] | undefined;
}

function getPerms(method: string): string[] | undefined {
  const fn = (LanguagesAdminController.prototype as unknown as Record<string, object>)[method];
  return Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, fn!) as string[] | undefined;
}

describe('Languages & Translations GCS 1:1 parity', () => {
  it('provides Tool Sphere master template, starter packs, and 68 world languages', () => {
    expect(WORLD_LANGUAGES.length).toBeGreaterThanOrEqual(65);
    expect(Object.keys(MASTER_EN_TEMPLATE).length).toBeGreaterThanOrEqual(50);
    expect(STARTER_PACKS.es).toBeDefined();
    expect(STARTER_PACKS.ar).toBeDefined();
    expect(STARTER_PACKS.hi).toBeDefined();
  });

  it('masks and unmasks protected Tool Sphere tokens without mutation', () => {
    const engine = new TranslationEngineService({} as never);
    const input = 'Welcome to Tool Sphere — convert PDF to JSON for {count} files via API.';
    const { masked, tokens } = engine.maskProtectedTokens(input);
    expect(masked).not.toContain('Tool Sphere');
    expect(masked).not.toContain('{count}');
    expect(masked).not.toContain('PDF');
    expect(masked).not.toContain('JSON');
    expect(engine.unmaskProtectedTokens(masked, tokens)).toBe(input);
  });

  it('returns 4-provider status reflecting vault keys and toggles', async () => {
    const prisma = {
      systemVariable: {
        findUnique: vi.fn().mockResolvedValue({
          value: JSON.stringify({
            freeAutoFlowEnabled: true,
            geminiEnabled: true,
            deeplEnabled: false,
            googleCloudEnabled: false,
          }),
        }),
      },
    };
    const settings = {
      getDecryptedSecret: vi.fn().mockImplementation(async (key: string) => {
        if (key === 'GEMINI_API_KEY') return 'AIza-test';
        return null;
      }),
    };
    const engine = new TranslationEngineService(prisma as never, settings as never);
    const status = await engine.getProvidersStatus();

    expect(status.providers).toHaveLength(4);
    const free = status.providers.find((p) => p.id === 'free_auto')!;
    const gemini = status.providers.find((p) => p.id === 'gemini')!;
    const deepl = status.providers.find((p) => p.id === 'deepl')!;
    const gc = status.providers.find((p) => p.id === 'google_cloud')!;
    expect(free.activeForRouting).toBe(true);
    expect(gemini.activeForRouting).toBe(true);
    expect(deepl.enabled).toBe(false);
    expect(gc.hasKey).toBe(false);
  });

  it('enforces explicit RBAC metadata on every LanguagesAdminController endpoint', () => {
    const readMethods = [
      'listPacks',
      'getCatalog',
      'getProviders',
      'getDailySync',
      'getDemand',
      'getSyncJob',
      'getPackDetails',
      'listEntries',
    ];
    for (const m of readMethods) {
      expect(getPerms(m), `GET ${m}`).toEqual(['view']);
    }

    expect(getRoles('updateProviders')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN']);
    expect(getPerms('updateProviders')).toEqual(['configure']);
    expect(getRoles('testProvider')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN']);
    expect(getPerms('testProvider')).toEqual(['configure']);
    expect(getRoles('setDailySync')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER']);
    expect(getPerms('setDailySync')).toEqual(['configure']);
    expect(getRoles('startSyncJob')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER']);
    expect(getPerms('startSyncJob')).toEqual(['edit']);
    expect(getRoles('resetPack')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER']);
    expect(getPerms('resetPack')).toEqual(['edit']);
    expect(getRoles('deletePack')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN']);
    expect(getPerms('deletePack')).toEqual(['delete']);
  });

  it('merges master EN, starter defaults, and DB overrides on public endpoint', async () => {
    const prisma = {
      languagePack: {
        findFirst: vi.fn().mockResolvedValue({
          code: 'es',
          direction: 'ltr',
          isEnabled: true,
          entries: [{ key: 'hero.headline', value: 'Titular Personalizado' }],
        }),
      },
    };
    const pub = new LanguagesPublicController(prisma as never, {} as never);
    const res = await pub.getPublicDictionary('es');
    expect(res.code).toBe('es');
    expect(res.messages['hero.headline']).toBe('Titular Personalizado');
    expect(res.messages['nav.allTools']).toBe(STARTER_PACKS.es!['nav.allTools']);
    expect(res.messages['tool.related']).toBe(MASTER_EN_TEMPLATE['tool.related']);
  });

  it('persists and retrieves unsupported visitor locale demand in SystemVariable', async () => {
    let stored: string | null = null;
    const prisma = {
      languagePack: { findUnique: vi.fn().mockResolvedValue(null) },
      systemVariable: {
        findUnique: vi.fn().mockImplementation(async () => (stored ? { value: stored } : null)),
        upsert: vi.fn().mockImplementation(async ({ create, update }: { create: { value: string }; update: { value: string } }) => {
          stored = stored ? update.value : create.value;
          return { value: stored };
        }),
        update: vi.fn().mockImplementation(async ({ data }: { data: { value: string } }) => {
          stored = data.value;
          return { value: stored };
        }),
      },
    };
    const pub = new LanguagesPublicController(prisma as never, {} as never);
    const admin = new LanguagesAdminController(prisma as never, { record: vi.fn() } as never, {} as never);

    expect(await pub.recordVisitorDemand({ code: 'en' })).toEqual({ recorded: false });
    expect(await pub.recordVisitorDemand({ code: 'fr' })).toEqual({ recorded: true, code: 'fr' });
    expect(await pub.recordVisitorDemand({ code: 'fr' })).toEqual({ recorded: true, code: 'fr' });
    const list = await admin.getDemand();
    expect(list.items).toHaveLength(1);
    expect(list.items[0]?.code).toBe('fr');
    expect(list.items[0]?.count).toBe(2);

    await admin.dismissDemand('fr');
    const after = await admin.getDemand();
    expect(after.items).toHaveLength(0);
  });
});
