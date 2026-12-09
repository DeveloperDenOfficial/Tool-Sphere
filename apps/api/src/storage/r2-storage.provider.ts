import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { StorageProvider } from './storage.provider.js';

@Injectable()
export class R2StorageProvider extends StorageProvider {
  private readonly client: S3Client | null;
  private readonly bucket: string;

  constructor() {
    super();
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    this.bucket = process.env.R2_BUCKET_NAME ?? 'toolsphere-dev';

    this.client =
      accountId && accessKeyId && secretAccessKey
        ? new S3Client({
            region: 'auto',
            endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
            credentials: { accessKeyId, secretAccessKey },
          })
        : null;
  }

  private requireClient(): S3Client {
    if (!this.client) {
      throw new Error('Cloudflare R2 credentials are not configured');
    }
    return this.client;
  }

  async createSignedUploadUrl(params: {
    readonly key: string;
    readonly contentType: string;
    readonly maxBytes: number;
    readonly expiresInSeconds: number;
  }): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: params.key,
      ContentType: params.contentType,
      ContentLength: params.maxBytes,
    });
    return getSignedUrl(this.requireClient(), command, { expiresIn: params.expiresInSeconds });
  }

  async createSignedDownloadUrl(params: {
    readonly key: string;
    readonly filename: string;
    readonly expiresInSeconds: number;
  }): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: params.key,
      ResponseContentDisposition: `attachment; filename="${params.filename.replace(/"/g, '')}"`,
    });
    return getSignedUrl(this.requireClient(), command, { expiresIn: params.expiresInSeconds });
  }

  async deleteObject(key: string): Promise<void> {
    await this.requireClient().send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}
