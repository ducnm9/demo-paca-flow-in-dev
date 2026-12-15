/**
 * Background-job contracts shared by the API (producer) and the worker (consumer).
 * Queue names and payload shapes live here so the two sides cannot drift apart.
 * See docs/playbooks/add-background-job.md.
 */

export const QUEUE = {
  /** Post-upload processing of a MediaAsset (probe metadata, thumbnails, ...). */
  MEDIA_PROCESS: 'media-process',
} as const;
export type QueueName = (typeof QUEUE)[keyof typeof QUEUE];

export interface MediaProcessJobData {
  mediaAssetId: string;
}
