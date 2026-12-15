import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/**
 * Thin R2/S3 client for the API. The API hands the browser a presigned PUT URL
 * (direct-to-R2 upload) and confirms the object landed. Not configured in dev → every call 503s with a
 * clear message rather than crashing.
 */
@Injectable()
export class StorageService {
  private client?: S3Client;

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.get<string>('S3_ENDPOINT') &&
      this.config.get<string>('S3_BUCKET') &&
      this.config.get<string>('S3_ACCESS_KEY_ID') &&
      this.config.get<string>('S3_SECRET_ACCESS_KEY'),
    );
  }

  private bucket(): string {
    const b = this.config.get<string>('S3_BUCKET');
    if (!b) throw new ServiceUnavailableException('Object storage (R2) is not configured');
    return b;
  }

  private s3(): S3Client {
    if (this.client) return this.client;
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException('Object storage (R2) is not configured');
    }
    this.client = new S3Client({
      region: this.config.get<string>('S3_REGION') ?? 'auto',
      endpoint: this.config.get<string>('S3_ENDPOINT'),
      forcePathStyle: true,
      credentials: {
        accessKeyId: this.config.getOrThrow<string>('S3_ACCESS_KEY_ID'),
        secretAccessKey: this.config.getOrThrow<string>('S3_SECRET_ACCESS_KEY'),
      },
    });
    return this.client;
  }

  /**
   * Presigned PUT URL for a direct browser upload. ContentType is bound into the
   * signature, so the browser MUST send the same Content-Type header on PUT.
   */
  signedPutUrl(key: string, contentType: string, expiresInSeconds = 900): Promise<string> {
    return getSignedUrl(
      this.s3(),
      new PutObjectCommand({ Bucket: this.bucket(), Key: key, ContentType: contentType }),
      { expiresIn: expiresInSeconds },
    );
  }

  /** Confirm an uploaded object exists; returns its real size, or null if absent. */
  async headObject(
    key: string,
  ): Promise<{ size: number | null; contentType: string | null } | null> {
    try {
      const r = await this.s3().send(new HeadObjectCommand({ Bucket: this.bucket(), Key: key }));
      return { size: r.ContentLength ?? null, contentType: r.ContentType ?? null };
    } catch {
      return null;
    }
  }
}
