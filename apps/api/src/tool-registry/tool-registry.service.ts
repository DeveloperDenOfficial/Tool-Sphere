import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { ExecutionMethod } from '@toolsphere/types';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ToolRegistryService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublicCategories() {
    const categories = await this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: {
          select: {
            tools: {
              where: { tool: { status: 'LIVE' } },
            },
          },
        },
      },
    });

    return categories
      .map((cat) => {
        const liveToolCount = cat._count.tools;
        return {
          id: cat.id,
          slug: cat.slug,
          name: cat.name,
          description: cat.description,
          liveToolCount,
          isIndexable: liveToolCount >= cat.minToolsToShow,
        };
      })
      .filter((cat) => cat.isIndexable);
  }

  async searchTools(params: {
    readonly q?: string;
    readonly categorySlug?: string;
    readonly executionMethod?: ExecutionMethod;
    readonly page?: number;
    readonly limit?: number;
  }) {
    const term = params.q?.trim();
    const safeLimit =
      params.limit && Number.isFinite(params.limit)
        ? Math.min(Math.max(1, Math.floor(params.limit)), 250)
        : 200;
    const safePage =
      params.page && Number.isFinite(params.page)
        ? Math.max(1, Math.floor(params.page))
        : 1;

    return this.prisma.tool.findMany({
      where: {
        status: 'LIVE',
        ...(params.executionMethod ? { executionMethod: params.executionMethod } : {}),
        ...(params.categorySlug
          ? { categories: { some: { category: { slug: params.categorySlug, isActive: true } } } }
          : { categories: { some: { category: { isActive: true } } } }),
        ...(term
          ? {
              OR: [
                { name: { contains: term, mode: 'insensitive' } },
                { shortDescription: { contains: term, mode: 'insensitive' } },
                { tags: { has: term.toLowerCase() } },
                { synonyms: { has: term.toLowerCase() } },
              ],
            }
          : {}),
      },
      include: {
        categories: {
          include: { category: { select: { slug: true } } },
        },
      },
      orderBy: { name: 'asc' },
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    });
  }

  async getToolBySlug(slug: string) {
    const tool = await this.prisma.tool.findFirst({
      where: {
        slug,
        status: 'LIVE',
        categories: { some: { category: { isActive: true } } },
      },
      include: {
        categories: {
          include: { category: { select: { slug: true, name: true } } },
        },
      },
    });

    if (!tool) {
      throw new NotFoundException(`Tool '${slug}' not found`);
    }
    return tool;
  }

  async assertToolLive(slug: string): Promise<void> {
    const tool = await this.prisma.tool.findUnique({
      where: { slug },
      select: {
        status: true,
        categories: { select: { category: { select: { isActive: true } } } },
      },
    });
    if (!tool) {
      throw new NotFoundException(`Tool '${slug}' not found`);
    }
    const hasActiveCategory =
      tool.categories.length === 0 || tool.categories.some((c) => c.category.isActive);
    if (tool.status !== 'LIVE' || !hasActiveCategory) {
      throw new ForbiddenException(`Tool '${slug}' is currently disabled or unavailable.`);
    }
  }

  async assertCategoryOrToolLive(opts: {
    readonly toolSlug?: string | undefined;
    readonly categorySlug: string;
  }): Promise<void> {
    if (opts.toolSlug) {
      await this.assertToolLive(opts.toolSlug);
      return;
    }
    const liveCount = await this.prisma.tool.count({
      where: {
        status: 'LIVE',
        categories: { some: { category: { slug: opts.categorySlug, isActive: true } } },
      },
    });
    if (liveCount === 0) {
      throw new ForbiddenException(`No live tools are currently enabled in '${opts.categorySlug}'.`);
    }
  }
}
