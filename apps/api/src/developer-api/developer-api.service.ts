import { BadRequestException, Injectable } from '@nestjs/common';
import { validateExternalFetchUrl } from '@toolsphere/validation';
import { randomBytes } from 'node:crypto';
import { hashToken } from '../identity/crypto.utils.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class DeveloperApiService {
  constructor(private readonly prisma: PrismaService) {}

  async createApiKey(workspaceId: string, name: string, scopes: string[]) {
    const rawSecret = `ts_live_${randomBytes(24).toString('hex')}`;
    const keyPrefix = rawSecret.slice(0, 14);
    const created = await this.prisma.apiKey.create({
      data: {
        workspaceId,
        name: name.trim(),
        keyPrefix,
        keyHash: hashToken(rawSecret),
        scopes,
      },
      select: { id: true, name: true, keyPrefix: true, scopes: true, createdAt: true },
    });

    return { ...created, secretKey: rawSecret };
  }

  async listApiKeys(workspaceId: string) {
    return this.prisma.apiKey.findMany({
      where: { workspaceId, revokedAt: null },
      select: { id: true, name: true, keyPrefix: true, scopes: true, lastUsedAt: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeApiKey(workspaceId: string, keyId: string) {
    await this.prisma.apiKey.updateMany({
      where: { id: keyId, workspaceId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revoked: true };
  }

  async registerWebhook(workspaceId: string, url: string, events: string[]) {
    const check = validateExternalFetchUrl(url);
    if (!check.ok || !check.url) {
      throw new BadRequestException(check.reason ?? 'Invalid webhook URL');
    }

    const signingSecret = `whsec_${randomBytes(24).toString('hex')}`;
    const created = await this.prisma.webhookEndpoint.create({
      data: {
        workspaceId,
        url: check.url.toString(),
        secretHash: hashToken(signingSecret),
        events,
      },
      select: { id: true, url: true, events: true, isActive: true, createdAt: true },
    });

    return { ...created, signingSecret };
  }

  async listWebhooks(workspaceId: string) {
    return this.prisma.webhookEndpoint.findMany({
      where: { workspaceId },
      select: { id: true, url: true, events: true, isActive: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
