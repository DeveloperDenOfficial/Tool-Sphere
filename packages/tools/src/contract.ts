import type {
  ExecutionMethod,
  ToolAccessTier,
  ToolClassification,
} from '@toolsphere/types';
import type { z } from 'zod';

export interface ToolMetadata {
  readonly canonicalId: string;
  readonly slug: string;
  readonly name: string;
  readonly shortDescription: string;
  readonly categorySlug: string;
  readonly classification: ToolClassification;
  readonly executionMethod: ExecutionMethod;
  readonly accessTier: ToolAccessTier;
  readonly version: string;
  readonly tags: readonly string[];
  readonly synonyms: readonly string[];
}

export interface ToolDefinition<
  TInput extends z.ZodTypeAny = z.ZodTypeAny,
  TOutput extends z.ZodTypeAny = z.ZodTypeAny,
> extends ToolMetadata {
  readonly inputSchema: TInput;
  readonly outputSchema: TOutput;
  readonly run: (input: z.infer<TInput>) => Promise<z.infer<TOutput>> | z.infer<TOutput>;
}

export interface AnyToolDefinition extends ToolMetadata {
  readonly inputSchema: z.ZodTypeAny;
  readonly outputSchema: z.ZodTypeAny;
  readonly run: (input: never) => Promise<unknown> | unknown;
}

export function defineTool<TInput extends z.ZodTypeAny, TOutput extends z.ZodTypeAny>(
  def: ToolDefinition<TInput, TOutput>,
): ToolDefinition<TInput, TOutput> {
  return def;
}

export interface CategorySeed {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly sortOrder: number;
  readonly minToolsToShow: number;
}
