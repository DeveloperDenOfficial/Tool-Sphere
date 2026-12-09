import { Injectable } from '@nestjs/common';
import type { EntitlementSnapshot } from '@toolsphere/contracts';
import { PLAN_FILE_LIMITS } from '@toolsphere/types';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class EntitlementService {
  constructor(private readonly prisma: PrismaService) {}

  async getWorkspaceEntitlement(workspaceId: string | null): Promise<EntitlementSnapshot> {
    if (!workspaceId) {
      return {
        planTier: 'GUEST',
        workspaceId: null,
        dailyServerRunsRemaining: 10,
        pdfMaxBytes: PLAN_FILE_LIMITS.GUEST.pdfMaxBytes,
        imageMaxBytes: PLAN_FILE_LIMITS.GUEST.imageMaxBytes,
        adFree: false,
      };
    }

    const activeSub = await this.prisma.subscription.findFirst({
      where: {
        workspaceId,
        status: { in: ['ACTIVE', 'TRIALING'] },
        currentPeriodEnd: { gt: new Date() },
      },
      include: { plan: true },
    });

    const tier = activeSub?.plan.tier === 'PRO' ? 'PRO' : 'FREE';
    const limits = tier === 'PRO' ? PLAN_FILE_LIMITS.PRO : PLAN_FILE_LIMITS.FREE;

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const todayRuns = await this.prisma.toolExecution.count({
      where: {
        workspaceId,
        createdAt: { gte: startOfDay },
      },
    });

    const dailyAllowance = tier === 'PRO' ? 1000 : 50;

    return {
      planTier: tier,
      workspaceId,
      dailyServerRunsRemaining: Math.max(0, dailyAllowance - todayRuns),
      pdfMaxBytes: limits.pdfMaxBytes,
      imageMaxBytes: limits.imageMaxBytes,
      adFree: tier === 'PRO',
    };
  }
}
