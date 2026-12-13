import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CloudinaryConfig {
  readonly cloudName: string;
  readonly apiKey: string;
  readonly apiSecret: string;
  readonly folder: string;
}

export interface SignedCloudinaryUpload {
  readonly uploadUrl: string;
  readonly fields: Record<string, string>;
  readonly publicId: string;
  readonly folder: string;
}

@Injectable()
export class CloudinaryStorageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings?: SystemSettingsService,
  ) {}

  async getActiveTarget(): Promise<{ target: string; folder: string }> {
    const row = await this.prisma.systemVariable.findUnique({
      where: { key: 'FILE_STORAGE_POLICY' },
      select: { value: true },
    });
    if (!row?.value) return { target: 'S3_R2', folder: 'toolsphere' };
    try {
      const parsed = JSON.parse(row.value) as { target?: string; folder?: string };
      return {
        target: parsed.target?.trim() || 'S3_R2',
        folder: parsed.folder?.trim().replace(/^\/+|\/+$/g, '') || 'toolsphere',
      };
    } catch {
      return { target: 'S3_R2', folder: 'toolsphere' };
    }
  }

  async resolveConfig(): Promise<CloudinaryConfig> {
    const [vaultCloud, vaultKey, vaultSecret, policy] = await Promise.all([
      this.settings ? this.settings.getDecryptedSecret('CLOUDINARY_CLOUD_NAME') : Promise.resolve(null),
      this.settings ? this.settings.getDecryptedSecret('CLOUDINARY_API_KEY') : Promise.resolve(null),
      this.settings ? this.settings.getDecryptedSecret('CLOUDINARY_API_SECRET') : Promise.resolve(null),
      this.getActiveTarget(),
    ]);

    const cloudName = vaultCloud?.trim() || process.env.CLOUDINARY_CLOUD_NAME?.trim() || '';
    const apiKey = vaultKey?.trim() || process.env.CLOUDINARY_API_KEY?.trim() || '';
    const apiSecret = vaultSecret?.trim() || process.env.CLOUDINARY_API_SECRET?.trim() || '';

    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error(
        'Cloudinary credentials are not fully configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in the API Keys Vault.',
      );
    }

    return { cloudName, apiKey, apiSecret, folder: policy.folder };
  }

  private signParams(params: Record<string, string>, apiSecret: string): string {
    const serialized = Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join('&');
    return createHash('sha1').update(`${serialized}${apiSecret}`).digest('hex');
  }

  async createSignedUpload(params: {
    readonly key: string;
    readonly resourceType?: 'image' | 'raw' | 'auto';
  }): Promise<SignedCloudinaryUpload> {
    const cfg = await this.resolveConfig();
    const resourceType = params.resourceType ?? 'image';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const cleanKey = params.key.replace(/^\/+/, '').replace(/\.[^.]+$/, '').replace(/\//g, '-');
    const publicId = cleanKey;
    const folder = cfg.folder;

    const toSign: Record<string, string> = {
      folder,
      public_id: publicId,
      timestamp,
    };
    const signature = this.signParams(toSign, cfg.apiSecret);

    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/upload`,
      fields: {
        api_key: cfg.apiKey,
        timestamp,
        signature,
        folder,
        public_id: publicId,
      },
      publicId: `${folder}/${publicId}`,
      folder,
    };
  }

  async deleteAsset(
    publicId: string,
    resourceType: 'image' | 'raw' = 'image',
  ): Promise<boolean> {
    const cfg = await this.resolveConfig();
    const timestamp = String(Math.floor(Date.now() / 1000));
    const toSign: Record<string, string> = { public_id: publicId, timestamp };
    const signature = this.signParams(toSign, cfg.apiSecret);

    const body = new URLSearchParams({
      public_id: publicId,
      timestamp,
      api_key: cfg.apiKey,
      signature,
    });
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/destroy`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(10_000),
      },
    );
    return res.ok;
  }
}
