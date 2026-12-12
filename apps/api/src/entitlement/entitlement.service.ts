import { Injectable } from '@nestjs/common';
import type { EntitlementSnapshot } from '@toolsphere/contracts';
import { PLAN_FILE_LIMITS } from '@toolsphere/types';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class EntitlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings?: SystemSettingsService,
  ) {}

  async getWorkspaceEntitlement(workspaceId: string | null): Promise<EntitlementSnapshot> {
    const vars = this.settings ? await this.settings.getVariables() : null;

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
    const baseLimits = tier === 'PRO' ? PLAN_FILE_LIMITS.PRO : PLAN_FILE_LIMITS.FREE;
    const planLimits = (activeSub?.plan.limitsJson ?? {}) as {
      pdfMaxBytes?: number;
      imageMaxBytes?: number;
      dailyAllowance?: number;
    };

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const todayRuns = await this.prisma.toolExecution.count({
      where: {
        workspaceId,
        createdAt: { gte: startOfDay },
      },
    });

    const dailyAllowance =
      planLimits.dailyAllowance ??
      (tier === 'PRO' ? 1000 : vars?.defaultFreeDailyRuns ?? 50);

    const pdfMaxBytes =
      planLimits.pdfMaxBytes ??
      (tier === 'PRO'
        ? (vars?.proMaxUploadMb ?? 100) * 1024 * 1024
        : (vars?.freeMaxUploadMb ?? 25) * 1024 * 1024);

    return {
      planTier: tier,
      workspaceId,
      dailyServerRunsRemaining: Math.max(0, dailyAllowance - todayRuns),
      pdfMaxBytes,
      imageMaxBytes: planLimits.imageMaxBytes ?? baseLimits.imageMaxBytes,
      adFree: tier === 'PRO',
    };
  }
}
