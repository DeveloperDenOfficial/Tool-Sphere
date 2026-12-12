import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_HOMEPAGE_HERO,
  HomepageHeroService,
} from '../admin/homepage-hero.service.js';

describe('HomepageHeroService publishing flow', () => {
  it('saves draft without changing published, then publish persists draft as published', async () => {
    let storedBodyMd: string | null = null;
    const prisma = {
      cmsPage: {
        findUnique: vi.fn().mockImplementation(async () =>
          storedBodyMd ? { bodyMd: storedBodyMd, updatedAt: new Date() } : null,
        ),
        upsert: vi.fn().mockImplementation(async ({ create }: { create: { bodyMd: string } }) => {
          storedBodyMd = create.bodyMd;
          return { id: 'cms-hero', bodyMd: storedBodyMd, updatedAt: new Date() };
        }),
      },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const svc = new HomepageHeroService(prisma as never, audit as never);

    await svc.saveDraft(
      {
        ...DEFAULT_HOMEPAGE_HERO,
        headline: 'Custom Live Headline',
        subheading: 'Updated supporting subheading for visitors.',
      },
      'admin-1',
      '127.0.0.1',
    );

    // Public still sees previous published (default) until published
    expect((await svc.getPublicHero()).headline).toBe(DEFAULT_HOMEPAGE_HERO.headline);

    await svc.publish('admin-1', '127.0.0.1');

    const pub = await svc.getPublicHero();
    expect(pub.headline).toBe('Custom Live Headline');
    expect(pub.subheading).toBe('Updated supporting subheading for visitors.');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'homepage.hero.published' }));
  });
});
