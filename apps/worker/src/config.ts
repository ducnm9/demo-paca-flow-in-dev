import { resolve } from 'node:path';
import * as dotenv from 'dotenv';
import { z } from 'zod';

// Load the repo-root .env (does not override already-set env, e.g. in Docker).
dotenv.config({ path: resolve(__dirname, '../../../.env') });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().default('redis://localhost:6379'),

  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(2),

  // Envelope-encryption master key (base64, 32 bytes) for @paca-flow-demo/crypto.
  TOKEN_ENCRYPTION_KEY: z.string().optional(),

  // R2 / S3-compatible storage. Optional at boot; required by jobs that touch R2.
  STORAGE_PROVIDER: z.string().default('r2'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  // LOCAL storage (STORAGE_PROVIDER=local). Same volume + secret as the api, so
  // the worker can write files and mint signed download links.
  UPLOAD_DIR: z.string().optional(),
  AUTH_SECRET: z.string().optional(),
  PUBLIC_API_URL: z.string().optional(),
  NEXT_PUBLIC_API_URL: z.string().optional(),
  /** LOCAL uploads that never completed (still PENDING) are deleted after this long. */
  LOCAL_ORPHAN_HOURS: z.coerce.number().positive().default(24),
});

export type WorkerConfig = z.infer<typeof schema>;

function load(): WorkerConfig {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = JSON.stringify(parsed.error.flatten().fieldErrors);
    throw new Error(`Invalid worker environment: ${issues}`);
  }
  return parsed.data;
}

export const config = load();
