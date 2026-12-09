import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  private assertPositiveInteger(amount: number): void {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new BadRequestException('Credit amount must be a positive integer');
    }
  }

  async reserveCredits(
    workspaceId: string,
    amount: number,
    idempotencyKey: string,
    referenceId?: string,
  ): Promise<{ readonly idempotentReplay: boolean }> {
    this.assertPositiveInteger(amount);

    return this.prisma.$transaction(
      async (tx) => {
        const existing = await tx.creditLedgerEntry.findUnique({ where: { idempotencyKey } });
        if (existing) {
          return { idempotentReplay: true };
        }

        const updated = await tx.creditAccount.updateMany({
          where: {
            workspaceId,
            availableBalance: { gte: amount },
          },
          data: {
            availableBalance: { decrement: amount },
            reservedBalance: { increment: amount },
          },
        });

        if (updated.count === 0) {
          throw new ConflictException({
            code: 'INSUFFICIENT_CREDITS',
            message: 'Insufficient available credits for this operation.',
          });
        }

        const account = await tx.creditAccount.findUniqueOrThrow({ where: { workspaceId } });

        await tx.creditLedgerEntry.create({
          data: {
            creditAccountId: account.id,
            entryType: 'RESERVE',
            amount: -amount,
            idempotencyKey,
            referenceId: referenceId ?? null,
          },
        });

        return { idempotentReplay: false };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async settleCredits(
    workspaceId: string,
    amount: number,
    idempotencyKey: string,
    referenceId?: string,
  ): Promise<{ readonly idempotentReplay: boolean }> {
    this.assertPositiveInteger(amount);

    return this.prisma.$transaction(
      async (tx) => {
        const existing = await tx.creditLedgerEntry.findUnique({ where: { idempotencyKey } });
        if (existing) {
          return { idempotentReplay: true };
        }

        const updated = await tx.creditAccount.updateMany({
          where: {
            workspaceId,
            reservedBalance: { gte: amount },
          },
          data: {
            reservedBalance: { decrement: amount },
          },
        });

        if (updated.count === 0) {
          throw new ConflictException({
            code: 'INVALID_RESERVATION',
            message: 'Reserved credits not found for settlement.',
          });
        }

        const account = await tx.creditAccount.findUniqueOrThrow({ where: { workspaceId } });

        await tx.creditLedgerEntry.create({
          data: {
            creditAccountId: account.id,
            entryType: 'SETTLE',
            amount: 0,
            idempotencyKey,
            referenceId: referenceId ?? null,
          },
        });

        return { idempotentReplay: false };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async releaseCredits(
    workspaceId: string,
    amount: number,
    idempotencyKey: string,
    referenceId?: string,
  ): Promise<{ readonly idempotentReplay: boolean }> {
    this.assertPositiveInteger(amount);

    return this.prisma.$transaction(
      async (tx) => {
        const existing = await tx.creditLedgerEntry.findUnique({ where: { idempotencyKey } });
        if (existing) {
          return { idempotentReplay: true };
        }

        const updated = await tx.creditAccount.updateMany({
          where: {
            workspaceId,
            reservedBalance: { gte: amount },
          },
          data: {
            reservedBalance: { decrement: amount },
            availableBalance: { increment: amount },
          },
        });

        if (updated.count === 0) {
          throw new ConflictException({
            code: 'INVALID_RESERVATION',
            message: 'Reserved credits not found for release.',
          });
        }

        const account = await tx.creditAccount.findUniqueOrThrow({ where: { workspaceId } });

        await tx.creditLedgerEntry.create({
          data: {
            creditAccountId: account.id,
            entryType: 'RELEASE',
            amount,
            idempotencyKey,
            referenceId: referenceId ?? null,
          },
        });

        return { idempotentReplay: false };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
