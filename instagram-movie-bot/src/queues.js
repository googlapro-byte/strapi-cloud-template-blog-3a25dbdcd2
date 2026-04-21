import { Queue, Worker, QueueEvents } from 'bullmq';
import IORedis from 'ioredis';
import { config } from './config.js';
import { childLogger } from './logger.js';

const log = childLogger('queues');

export const QUEUE_NAMES = {
  find: 'find',
  clip: 'clip',
  caption: 'caption',
  post: 'post',
};

let connection = null;
const queues = new Map();
const workers = new Map();
const events = new Map();

// In-memory fallback for environments without Redis.
// Runs handlers synchronously in order — fine for the skeleton / CLI flows.
const inMemoryHandlers = new Map();

function getConnection() {
  if (connection) return connection;
  if (!config.redis.enabled) return null;
  connection = new IORedis(config.redis.url, { maxRetriesPerRequest: null });
  connection.on('error', (err) => log.warn({ err: err.message }, 'redis error'));
  return connection;
}

export function getQueue(name) {
  if (!config.redis.enabled) return null;
  if (queues.has(name)) return queues.get(name);
  const q = new Queue(name, { connection: getConnection() });
  queues.set(name, q);
  return q;
}

export function registerWorker(name, handler) {
  inMemoryHandlers.set(name, handler);
  if (!config.redis.enabled) {
    log.info({ queue: name }, 'registered handler (in-memory mode, no redis)');
    return null;
  }
  if (workers.has(name)) return workers.get(name);
  const worker = new Worker(
    name,
    async (job) => {
      log.info({ queue: name, jobId: job.id, data: job.data }, 'job start');
      const result = await handler(job.data, job);
      log.info({ queue: name, jobId: job.id }, 'job done');
      return result;
    },
    { connection: getConnection(), concurrency: 1 }
  );
  worker.on('failed', (job, err) => log.error({ queue: name, jobId: job?.id, err: err.message }, 'job failed'));
  workers.set(name, worker);

  const qe = new QueueEvents(name, { connection: getConnection() });
  events.set(name, qe);
  return worker;
}

export async function enqueue(name, data, opts = {}) {
  if (!config.redis.enabled) {
    const handler = inMemoryHandlers.get(name);
    if (!handler) {
      log.warn({ queue: name }, 'no handler registered for in-memory enqueue');
      return null;
    }
    log.info({ queue: name, data }, 'in-memory enqueue → running synchronously');
    return handler(data, { id: `sync-${Date.now()}`, data });
  }
  const q = getQueue(name);
  const jobId = opts.jobId || `${name}:${data?.movieId ?? Date.now()}`;
  return q.add(name, data, { jobId, removeOnComplete: 100, removeOnFail: 100, ...opts });
}

export async function shutdown() {
  for (const w of workers.values()) await w.close();
  for (const qe of events.values()) await qe.close();
  for (const q of queues.values()) await q.close();
  if (connection) await connection.quit();
}
