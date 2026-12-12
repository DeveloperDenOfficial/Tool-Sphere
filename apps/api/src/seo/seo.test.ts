import { describe, expect, it, vi } from 'vitest';
import {
  SeoRedirectInputSchema,
  SeoRouteConfigInputSchema,
  normalizeInternalPath,
} from './seo.validators.js';
import { SeoService } from './seo.service.js';

describe('SEO validators', () => {
  it('normalizes internal paths safely', () => {
    expect(normalizeInternalPath('tools/merge-pdf/')).toBe('/tools/merge-pdf');
    expect(normalizeInternalPath('/')).toBe('/');
    expect(normalizeInternalPath('   ')).toBe('/');
  });

  it('rejects route patterns with traversal or spaces', () => {
    expect(
      SeoRouteConfigInputSchema.safeParse({ routePattern: '/../secret' }).success,
    ).toBe(false);
    expect(
      SeoRouteConfigInputSchema.safeParse({ routePattern: '/bad path' }).success,
    ).toBe(false);
  });

  it('rejects identical redirect source and destination', () => {
    const parsed = SeoRedirectInputSchema.safeParse({
      sourcePath: '/old',
      destinationPath: '/old',
      statusCode: 301,
    });
    expect(parsed.success).toBe(false);
  });
});

describe('SeoService', () => {
  it('blocks mutations when SEO publishing is paused', async () => {
    const prisma = {
      seoTechnicalConfig: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'tech-1',
          key: 'TECHNICAL_SEO',
          robotsExtra: '',
          llmsTxt: '',
          publishingPaused: true,
        }),
      },
    };
    const audit = { record: vi.fn() };
    const service = new SeoService(prisma as never, audit as never);
    await expect(
      service.upsertRoute(
        {
          routePattern: '/tools/merge-pdf',
          robotsDirective: 'index, follow',
          seoStatus: 'PUBLISHED',
          isIndexable: true,
        },
        'admin-1',
      ),
    ).rejects.toThrow('paused');
  });
});
