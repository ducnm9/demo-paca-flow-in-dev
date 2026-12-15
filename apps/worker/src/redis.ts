import IORedis from 'ioredis';
import { config } from './config';

/**
 * Shared Redis connection for BullMQ.
 * `maxRetriesPerRequest: null` is required by BullMQ for blocking commands.
 */
export const connection = new IORedis(config.REDIS_URL, {
  maxRetriesPerRequest: null,
});
