import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Optional,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { CronMaintenanceRequestSchema } from '@toolsphere/contracts';
import { timingSafeEqual } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CloudinaryStorageService } from '../storage/cloudinary-storage.service.js';
import { StorageProvider } from '../storage/storage.provider.js';

function verifyCronSecret(provided: string | undefined, expected: string | undefined): boolean {
  if (!provided || !expected || expected.length < 32) {
    return false;
  }
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

const CLEANUP_BATCH_LIMIT = 100;
const STALE_RESERVATION_MS = 15 * 60 * 1000; // 15 minutes

@Controller('internal/cron')
export class CronController {
  private readonly logger = new Logger(CronController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageProvider,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
    @Optional() private readonly cloudinary?: CloudinaryStorageService,
  ) {}

  @Post('maintenance')
  @HttpCode(HttpStatus.OK)
  async runMaintenance(
    @Headers('x-cron-secret') secret: string | undefined,
    @Body() body: unknown,
  ) {
    if (!verifyCronSecret(secret, process.env.CRON_SECRET)) {
      throw new UnauthorizedException('Invalid cron secret');
    }

    const parsed = CronMaintenanceRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_CRON_PAYLOAD',
        message: 'Invalid maintenance task request',
        details: parsed.error.flatten(),
      });
    }

    const results: Record<string, unknown> = {};

    for (const task of parsed.data.tasks) {
      if (task === 'cleanup_expired_guest_files') {
        results[task] = await this.cleanupExpiredFiles();
      } else if (task === 'reconcile_credit_reservations') {
        results[task] = await this.reconcileStaleReservations();
      } else {
        results[task] = { skipped: true, reason: 'unknown_task' };
      }
    }

    await this.audit.record({
      action: 'system.cron_maintenance',
      entityType: 'system',
      metadata: results as never,
    });

    return {
      accepted: true,
      tasks: parsed.data.tasks,
      results,
      executedAt: new Date().toISOString(),
    };
  }

  private async cleanupExpiredFiles(): Promise<{ deleted: number; failed: number }> {
    const expired = await this.prisma.storedFile.findMany({
      where: { expiresAt: { lt: new Date() } },
      take: CLEANUP_BATCH_LIMIT,
      select: { id: true, r2Key: true },
    });

    let deleted = 0;
    let failed = 0;
    const activeTarget = this.cloudinary ? (await this.cloudinary.getActiveTarget()).target : 'S3_R2';

    for (const file of expired) {
      try {
        if (
          this.cloudinary &&
          (file.r2Key.startsWith('cloudinary:') || activeTarget === 'CLOUDINARY')
        ) {
          const publicId = file.r2Key.replace(/^cloudinary:/, '');
          await this.cloudinary.deleteAsset(publicId, 'raw');
          await this.cloudinary.deleteAsset(publicId, 'image');
        } else {
          await this.storage.deleteObject(file.r2Key);
        }
        await this.prisma.storedFile.delete({ where: { id: file.id } });
        deleted += 1;
      } catch (err) {
        failed += 1;
        this.logger.error(`StoredFile cleanup failed for id=${file.id}: ${err instanceof Error ? err.message : 'unknown'}`);
      }
    }

    return { deleted, failed };
  }

  private async reconcileStaleReservations(): Promise<{ checked: number; released: number }> {
    const cutoff = new Date(Date.now() - STALE_RESERVATION_MS);
    const staleReserves = await this.prisma.creditLedgerEntry.findMany({
      where: {
        entryType: 'RESERVE',
        createdAt: { lt: cutoff },
        idempotencyKey: { startsWith: 'ai:reserve:' },
      },
      take: CLEANUP_BATCH_LIMIT,
      include: { creditAccount: { select: { workspaceId: true } } },
    });

    let released = 0;

    for (const entry of staleReserves) {
      const opKey = entry.idempotencyKey.slice('ai:reserve:'.length);
      const settleKey = `ai:settle:${opKey}`;
      const releaseKey = `ai:release:${opKey}`;

      const existingOutcome = await this.prisma.creditLedgerEntry.findFirst({
        where: { idempotencyKey: { in: [settleKey, releaseKey] } },
        select: { id: true },
      });

      if (existingOutcome) continue;

      const amount = Math.abs(entry.amount);
      if (amount <= 0) continue;

      const res = await this.ledger
        .releaseCredits(entry.creditAccount.workspaceId, amount, releaseKey, entry.referenceId ?? undefined, {
          reconciledBy: 'cron_maintenance',
          originalReserveId: entry.id,
        })
        .catch(() => null);

      if (res && !res.idempotentReplay) released += 1;
    }

    return { checked: staleReserves.length, released };
  }
}
