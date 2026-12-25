import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { pool } from './db.js';
import { createDailyReminderLogs } from './reminderLogs.js';

const queueName = 'daily-reminder-logs';
const connection = new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
  maxRetriesPerRequest: null,
});
const queue = new Queue(queueName, { connection });

const worker = new Worker(queueName, async () => {
  const rows = await createDailyReminderLogs();
  console.log(`Daily reminder log recorded for ${rows.length} patient(s).`);
}, {
  connection,
  concurrency: 1,
});

worker.on('failed', (job, error) => {
  console.error(`Daily reminder job ${job?.id ?? 'unknown'} failed:`, error);
});
worker.on('error', (error) => console.error('Reminder worker error:', error));

await queue.upsertJobScheduler(
  'daily-reminder-log',
  { pattern: '0 0 * * *', tz: 'Etc/UTC' },
  {
    name: 'daily-reminder-log',
    data: {},
    opts: { attempts: 3, backoff: { type: 'exponential', delay: 30000 } },
  },
);
await worker.waitUntilReady();
console.log('Daily reminder worker scheduled for 00:00 UTC.');

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    worker.close().then(async () => {
      await queue.close();
      await connection.quit();
      await pool.end();
      process.exit(0);
    });
  });
}
