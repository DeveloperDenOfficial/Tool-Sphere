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
    const [vaultEndpoint, vaultBucket, vaultAccessKey, vaultSecretKey] = await Promise.all([
      this.settings?.getDecryptedSecret('R2_ENDPOINT'),
      this.settings?.getDecryptedSecret('R2_BUCKET'),
      this.settings?.getDecryptedSecret('R2_ACCESS_KEY_ID'),
      this.settings?.getDecryptedSecret('R2_SECRET_ACCESS_KEY'),
    ]);

    const accountId = process.env.R2_ACCOUNT_ID?.trim();
    const endpoint =
      vaultEndpoint?.trim() || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');
    const bucket = vaultBucket?.trim() || process.env.R2_BUCKET_NAME?.trim() || 'toolsphere-dev';
    const accessKeyId = vaultAccessKey?.trim() || process.env.R2_ACCESS_KEY_ID?.trim() || '';
    const secretAccessKey = vaultSecretKey?.trim() || process.env.R2_SECRET_ACCESS_KEY?.trim() || '';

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
