import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { StorageProvider } from './storage.provider.js';

@Injectable()
export class R2StorageProvider extends StorageProvider {
  private cachedKey = '';
  private cachedClient: S3Client | null = null;

  constructor(private readonly settings?: SystemSettingsService) {
    super();
  }

  private async resolveConfig(): Promise<{ client: S3Client; bucket: string }> {
    const r2 = this.settings ? await this.settings.getR2ConfigStatus() : null;
    const accountId = process.env.R2_ACCOUNT_ID?.trim();
    const endpoint =
      r2?.endpoint ||
      process.env.R2_ENDPOINT?.trim() ||
      (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');
    const bucket = r2?.bucket || process.env.R2_BUCKET?.trim() || process.env.R2_BUCKET_NAME?.trim() || 'toolsphere-dev';
    const accessKeyId = r2?.accessKeyId || process.env.R2_ACCESS_KEY_ID?.trim() || '';
    const secretAccessKey = r2?.secretAccessKey || process.env.R2_SECRET_ACCESS_KEY?.trim() || '';

    if (!endpoint || !accessKeyId || !secretAccessKey) {
      throw new Error('Cloudflare R2 credentials are not configured');
    }

    const cacheSig = `${endpoint}|${accessKeyId}|${secretAccessKey}`;
    if (!this.cachedClient || this.cachedKey !== cacheSig) {
      this.cachedClient = new S3Client({
        region: 'auto',
        endpoint,
        credentials: { accessKeyId, secretAccessKey },
      });
      this.cachedKey = cacheSig;
    }

    return { client: this.cachedClient, bucket };
  }

  async createSignedUploadUrl(params: {
    readonly key: string;
    readonly contentType: string;
    readonly maxBytes: number;
    readonly expiresInSeconds: number;
  }): Promise<string> {
    const { client, bucket } = await this.resolveConfig();
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      ContentType: params.contentType,
      ContentLength: params.maxBytes,
    });
    return getSignedUrl(client, command, { expiresIn: params.expiresInSeconds });
  }

  async createSignedDownloadUrl(params: {
    readonly key: string;
    readonly filename: string;
    readonly expiresInSeconds: number;
  }): Promise<string> {
    const { client, bucket } = await this.resolveConfig();
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: params.key,
      ResponseContentDisposition: `attachment; filename="${params.filename.replace(/"/g, '')}"`,
    });
    return getSignedUrl(client, command, { expiresIn: params.expiresInSeconds });
  }

  async deleteObject(key: string): Promise<void> {
    const { client, bucket } = await this.resolveConfig();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }
}
