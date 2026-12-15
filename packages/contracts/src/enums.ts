/**
 * Domain enums shared across api / worker / web.
 *
 * Declared as `const` objects + derived string-literal unions so this package
 * has ZERO runtime dependencies (no Prisma import). Values MUST stay in
 * lock-step with packages/database/prisma/schema.prisma (and the hand-copied
 * unions in apps/web/src/lib/types.ts).
 */

export const EntityStatus = {
  ACTIVE: 'ACTIVE',
  DISABLED: 'DISABLED',
  ARCHIVED: 'ARCHIVED',
} as const;
export type EntityStatus = (typeof EntityStatus)[keyof typeof EntityStatus];

export const StorageProviderKind = {
  R2: 'R2',
  LOCAL: 'LOCAL',
} as const;
export type StorageProviderKind = (typeof StorageProviderKind)[keyof typeof StorageProviderKind];

export const MediaSyncStatus = {
  PENDING: 'PENDING',
  SYNCED: 'SYNCED',
  FAILED: 'FAILED',
  PURGED: 'PURGED',
} as const;
export type MediaSyncStatus = (typeof MediaSyncStatus)[keyof typeof MediaSyncStatus];
