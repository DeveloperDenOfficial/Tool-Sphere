export abstract class StorageProvider {
  abstract createSignedUploadUrl(params: {
    readonly key: string;
    readonly contentType: string;
    readonly maxBytes: number;
    readonly expiresInSeconds: number;
  }): Promise<string>;

  abstract createSignedDownloadUrl(params: {
    readonly key: string;
    readonly filename: string;
    readonly expiresInSeconds: number;
  }): Promise<string>;

  abstract deleteObject(key: string): Promise<void>;
}
