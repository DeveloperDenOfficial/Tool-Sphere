import { HttpException, HttpStatus, Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Lightweight sliding-window rate limiter for auth & SSRF endpoints.
 * Prevents brute-force credential stuffing and abuse without locking accounts permanently.
 */
@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private readonly buckets = new Map<string, Bucket>();
  private readonly windowMs = 60_000; // 1 minute
  private readonly maxAuthRequests = 20;
  private readonly maxGeneralRequests = 120;

  use(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const path = req.originalUrl || req.url;
    const isSensitive =
      path.includes('/auth/login') ||
      path.includes('/auth/register') ||
      path.includes('/auth/admin/') ||
      path.includes('/tools/seo/fetch-url');

    const limit = isSensitive ? this.maxAuthRequests : this.maxGeneralRequests;
    const key = `${req.ip ?? 'unknown'}:${isSensitive ? 'sensitive' : 'general'}`;

    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      if (this.buckets.size > 5000) {
        for (const [k, v] of this.buckets.entries()) {
          if (v.resetAt <= now) this.buckets.delete(k);
        }
      }
      next();
      return;
    }

    existing.count += 1;
    const remaining = Math.max(0, limit - existing.count);
    res.setHeader('x-ratelimit-limit', String(limit));
    res.setHeader('x-ratelimit-remaining', String(remaining));

    if (existing.count > limit) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('retry-after', String(retryAfterSec));
      throw new HttpException(
        `Too many requests. Please wait ${retryAfterSec} seconds and try again.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    next();
  }
}
