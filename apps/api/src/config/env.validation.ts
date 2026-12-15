import { z } from 'zod';

/**
 * Environment schema — validated at boot. Mirrors .env.example.
 * The app refuses to start on invalid config (fail fast).
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),

  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().default('redis://localhost:6379'),

  AUTH_SECRET: z.string().min(16, 'AUTH_SECRET must be at least 16 chars'),
  // Comma-separated browser origins allowed by CORS (defaults to APP_BASE_URL).
  CORS_ORIGINS: z.string().optional(),
  // Swagger UI is off in production unless explicitly enabled.
  ENABLE_SWAGGER: z.enum(['true', 'false']).optional(),
  SESSION_COOKIE_NAME: z.string().default('paca_session'),

  // Master key for @paca-flow-demo/crypto (encrypting stored secrets). Optional in dev, required in production.
  TOKEN_ENCRYPTION_KEY: z.string().optional(),

  // Public URL of the web app (default CORS origin; redirect target for auth-related callbacks).
  APP_BASE_URL: z.string().default('http://localhost:3000'),

  // Object storage (Cloudflare R2 / S3-compatible). Optional in dev; required
  // for uploads to actually store bytes.
  STORAGE_PROVIDER: z.string().default('r2'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  // LOCAL storage (STORAGE_PROVIDER=local): files live on a volume shared with
  // the worker. Public base URL of this API is used to build signed
  // upload/download links.
  UPLOAD_DIR: z.string().optional(),
  LOCAL_MAX_UPLOAD_MB: z.coerce.number().int().positive().default(500),
  PUBLIC_API_URL: z.string().optional(),
  NEXT_PUBLIC_API_URL: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

/** Extra rules that only apply when NODE_ENV=production. */
function productionIssues(env: Env): string[] {
  if (env.NODE_ENV !== 'production') return [];
  const issues: string[] = [];
  if (env.AUTH_SECRET.length < 32)
    issues.push('AUTH_SECRET must be at least 32 chars in production');
  if (!env.TOKEN_ENCRYPTION_KEY) issues.push('TOKEN_ENCRYPTION_KEY is required in production');
  return issues;
}

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const issues = JSON.stringify(parsed.error.flatten().fieldErrors);
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const issues = productionIssues(parsed.data);
  if (issues.length) throw new Error(`Invalid environment configuration: ${issues.join('; ')}`);
  return parsed.data;
}
