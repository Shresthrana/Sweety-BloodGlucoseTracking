import { query } from './db.js';

export async function createDailyReminderLogs() {
  const { rows } = await query(
    `WITH user_counts AS (
       SELECT u.id AS user_id, (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS date,
              COUNT(r.id)::int AS reading_count
       FROM users u
       LEFT JOIN readings r
         ON r.user_id = u.id AND r.date = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date
       WHERE u.role = 'patient'
       GROUP BY u.id
     )
     INSERT INTO daily_reminder_logs (user_id, date, reading_count)
     SELECT user_id, date, reading_count FROM user_counts WHERE reading_count < 4
     ON CONFLICT (user_id, date) DO NOTHING
     RETURNING user_id`,
  );
  return rows;
}
