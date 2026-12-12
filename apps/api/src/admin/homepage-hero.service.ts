import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const HOMEPAGE_HERO_CMS_SLUG = '__homepage_hero__';

export const HomepageHeroConfigSchema = z.object({
  headline: z.string().trim().min(3).max(120),
  subheading: z.string().trim().min(5).max(320),
  visible: z.boolean(),
  layout: z.enum(['centered', 'left']),
  textAlign: z.enum(['center', 'left']),
  showCategoryCards: z.boolean(),
  showRecentTools: z.boolean(),
  // Optional legacy fields accepted for backward compatibility without throwing 400
  categoryInstruction: z.string().trim().max(180).optional(),
  tagline: z.string().trim().max(80).optional(),
  ctaText: z.string().trim().max(40).optional(),
  ctaHref: z.string().trim().max(200).optional(),
});

export type HomepageHeroConfig = z.infer<typeof HomepageHeroConfigSchema>;

export const DEFAULT_HOMEPAGE_HERO: HomepageHeroConfig = {
  headline: 'Every tool you need. One place.',
  subheading:
    'Discover simple, powerful tools for everyday tasks. From PDFs and images to developer utilities and productivity tools — find what you need and get things done.',
  visible: true,
  layout: 'centered',
  textAlign: 'center',
  showCategoryCards: true,
  showRecentTools: true,
};

interface StoredHeroPayload {
  draft: HomepageHeroConfig;
  published: HomepageHeroConfig;
  previousPublished: HomepageHeroConfig | null;
}

@Injectable()
export class HomepageHeroService {
  private readonly logger = new Logger(HomepageHeroService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private normalize(input: HomepageHeroConfig): HomepageHeroConfig {
    return {
      headline: input.headline,
      subheading: input.subheading,
      visible: input.visible,
      layout: input.layout,
      textAlign: input.textAlign,
      showCategoryCards: input.showCategoryCards,
      showRecentTools: input.showRecentTools,
    };
  }

  private parseStored(bodyMd: string | null | undefined): StoredHeroPayload {
    if (!bodyMd) {
      return {
        draft: DEFAULT_HOMEPAGE_HERO,
        published: DEFAULT_HOMEPAGE_HERO,
        previousPublished: null,
      };
    }
    try {
      const raw = JSON.parse(bodyMd) as Partial<StoredHeroPayload>;
      const draft = HomepageHeroConfigSchema.safeParse(raw.draft);
      const published = HomepageHeroConfigSchema.safeParse(raw.published);
      const prev = HomepageHeroConfigSchema.safeParse(raw.previousPublished);
      return {
        draft: draft.success ? this.normalize(draft.data) : DEFAULT_HOMEPAGE_HERO,
        published: published.success ? this.normalize(published.data) : DEFAULT_HOMEPAGE_HERO,
        previousPublished: prev.success ? this.normalize(prev.data) : null,
      };
    } catch {
      return {
        draft: DEFAULT_HOMEPAGE_HERO,
        published: DEFAULT_HOMEPAGE_HERO,
        previousPublished: null,
      };
    }
  }

  private async upsertPayload(payload: StoredHeroPayload, status: 'DRAFT' | 'PUBLISHED') {
    const serialized = JSON.stringify(payload);
    return this.prisma.cmsPage.upsert({
      where: { slug: HOMEPAGE_HERO_CMS_SLUG },
      create: {
        slug: HOMEPAGE_HERO_CMS_SLUG,
        title: 'Homepage Hero Configuration',
        bodyMd: serialized,
        status,
      },
      update: {
        bodyMd: serialized,
        status,
      },
    });
  }

  private async triggerRevalidate() {
    const url = process.env.WEB_REVALIDATE_URL;
    const secret = process.env.REVALIDATE_SECRET;
    if (!url || !secret) return;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-revalidate-secret': secret,
        },
        body: JSON.stringify({ path: '/' }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        this.logger.warn(`Web revalidation returned HTTP ${res.status} for ${url}`);
      }
    } catch (err) {
      this.logger.warn(`Web revalidation failed for ${url}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async getPublicHero(): Promise<HomepageHeroConfig> {
    try {
      const row = await this.prisma.cmsPage.findUnique({
        where: { slug: HOMEPAGE_HERO_CMS_SLUG },
        select: { bodyMd: true },
      });
      return this.parseStored(row?.bodyMd).published;
    } catch (err) {
      this.logger.error(
        `Failed to load published homepage hero from DB: ${err instanceof Error ? err.message : String(err)}`,
      );
      return DEFAULT_HOMEPAGE_HERO;
    }
  }

  async getAdminHero() {
    const row = await this.prisma.cmsPage.findUnique({
      where: { slug: HOMEPAGE_HERO_CMS_SLUG },
      select: { bodyMd: true, updatedAt: true },
    });
    const parsed = this.parseStored(row?.bodyMd);
    return {
      ...parsed,
      defaults: DEFAULT_HOMEPAGE_HERO,
      updatedAt: row?.updatedAt ?? null,
    };
  }

  async saveDraft(input: HomepageHeroConfig, actorId: string, ipAddress?: string) {
    const row = await this.prisma.cmsPage.findUnique({
      where: { slug: HOMEPAGE_HERO_CMS_SLUG },
      select: { bodyMd: true },
    });
    const current = this.parseStored(row?.bodyMd);
    const next: StoredHeroPayload = { ...current, draft: this.normalize(input) };
    const saved = await this.upsertPayload(next, 'DRAFT');

    await this.audit.record({
      actorId,
      action: 'homepage.hero.draft_saved',
      entityType: 'cms_page',
      entityId: saved.id,
      ...(ipAddress ? { ipAddress } : {}),
    });

    return { ...next, defaults: DEFAULT_HOMEPAGE_HERO, updatedAt: saved.updatedAt };
  }

  async publish(actorId: string, ipAddress?: string) {
    const row = await this.prisma.cmsPage.findUnique({
      where: { slug: HOMEPAGE_HERO_CMS_SLUG },
      select: { bodyMd: true },
    });
    const current = this.parseStored(row?.bodyMd);
    const next: StoredHeroPayload = {
      draft: current.draft,
      published: current.draft,
      previousPublished: current.published,
    };
    const saved = await this.upsertPayload(next, 'PUBLISHED');
    await this.triggerRevalidate();

    await this.audit.record({
      actorId,
      action: 'homepage.hero.published',
      entityType: 'cms_page',
      entityId: saved.id,
      ...(ipAddress ? { ipAddress } : {}),
    });

    return { ...next, defaults: DEFAULT_HOMEPAGE_HERO, updatedAt: saved.updatedAt };
  }

  async revert(actorId: string, ipAddress?: string) {
    const row = await this.prisma.cmsPage.findUnique({
      where: { slug: HOMEPAGE_HERO_CMS_SLUG },
      select: { bodyMd: true },
    });
    const current = this.parseStored(row?.bodyMd);
    const target = current.previousPublished ?? DEFAULT_HOMEPAGE_HERO;
    const next: StoredHeroPayload = {
      draft: target,
      published: target,
      previousPublished: current.published,
    };
    const saved = await this.upsertPayload(next, 'PUBLISHED');
    await this.triggerRevalidate();

    await this.audit.record({
      actorId,
      action: 'homepage.hero.reverted',
      entityType: 'cms_page',
      entityId: saved.id,
      ...(ipAddress ? { ipAddress } : {}),
    });

    return { ...next, defaults: DEFAULT_HOMEPAGE_HERO, updatedAt: saved.updatedAt };
  }

  async restoreDefaults(actorId: string, ipAddress?: string) {
    const row = await this.prisma.cmsPage.findUnique({
      where: { slug: HOMEPAGE_HERO_CMS_SLUG },
      select: { bodyMd: true },
    });
    const current = this.parseStored(row?.bodyMd);
    const next: StoredHeroPayload = {
      draft: DEFAULT_HOMEPAGE_HERO,
      published: current.published,
      previousPublished: current.previousPublished,
    };
    const saved = await this.upsertPayload(next, 'DRAFT');

    await this.audit.record({
      actorId,
      action: 'homepage.hero.defaults_restored',
      entityType: 'cms_page',
      entityId: saved.id,
      ...(ipAddress ? { ipAddress } : {}),
    });

    return { ...next, defaults: DEFAULT_HOMEPAGE_HERO, updatedAt: saved.updatedAt };
  }
}
