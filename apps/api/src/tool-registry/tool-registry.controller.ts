import { Controller, Get, Param, Query } from '@nestjs/common';
import type { ExecutionMethod } from '@toolsphere/types';
import { ToolRegistryService } from './tool-registry.service.js';

@Controller('registry')
export class ToolRegistryController {
  constructor(private readonly registry: ToolRegistryService) {}

  @Get('categories')
  async categories() {
    const categories = await this.registry.listPublicCategories();
    return { categories };
  }

  @Get('tools')
  async tools(
    @Query('q') q?: string,
    @Query('category') categorySlug?: string,
    @Query('executionMethod') executionMethod?: ExecutionMethod,
  ) {
    const tools = await this.registry.searchTools({
      ...(q ? { q } : {}),
      ...(categorySlug ? { categorySlug } : {}),
      ...(executionMethod ? { executionMethod } : {}),
    });
    return { tools };
  }

  @Get('tools/:slug')
  async toolBySlug(@Param('slug') slug: string) {
    const tool = await this.registry.getToolBySlug(slug);
    return { tool };
  }
}
