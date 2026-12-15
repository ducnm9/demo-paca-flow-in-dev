// Shapes returned by the API (mirrors the NestJS SAFE_SELECTs).
// Kept local to the web app so the UI has no build-time coupling to the API.
// When an API response or an enum changes, update this file by hand in the same
// change (enums also live in packages/contracts and the Prisma schema).

export type MediaSyncStatus = 'PENDING' | 'SYNCED' | 'FAILED' | 'PURGED';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
}

export interface Project {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  defaultLanguage: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  projectId: string;
  originalFilename: string;
  mimeType: string;
  /** BigInt serialized as a string by the API. */
  fileSize: string | null;
  storageProvider: string;
  storageKey: string | null;
  syncStatus: MediaSyncStatus;
  syncError: string | null;
  createdAt: string;
  updatedAt: string;
}
