import { Router } from 'express';
import { query } from './db.js';
import { isValidDate, reportRanges } from './dates.js';
import { cacheReport, getCachedReport } from './reportCache.js';

export const reportsRouter = Router();

async function summary(userId, { from, to }) {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS count, MAX(value) AS highest, MIN(value) AS lowest,
            ROUND(AVG(value), 1)::float AS average
     FROM readings WHERE user_id = $1 AND date BETWEEN $2 AND $3`,
    [userId, from, to]
  );
  return { from, to, ...rows[0] };
}

export async function buildReport(userId, date) {
  const ranges = reportRanges(date);
  const [daily, monthToDate, previousMonth] = await Promise.all(
    Object.values(ranges).map((range) => summary(userId, range))
  );
  const { rows } = await query(
    `SELECT id, slot, value FROM readings WHERE user_id = $1 AND date = $2
     ORDER BY array_position(ARRAY['morning_fasting','after_breakfast','after_lunch','after_dinner'], slot)`,
    [userId, date]
  );
  const { rows: monthlyTrend } = await query(
    `SELECT date, ROUND(AVG(value), 1)::float AS average
     FROM readings WHERE user_id = $1 AND date BETWEEN $2 AND $3
     GROUP BY date ORDER BY date`,
    [userId, ranges.monthToDate.from, ranges.monthToDate.to]
  );
  return { daily: { ...daily, readings: rows }, monthToDate, previousMonth, monthlyTrend };
}

reportsRouter.get('/', async (req, res) => {
  const { date } = req.query;
  if (!isValidDate(date)) return res.status(400).json({ error: 'Please choose a valid date.' });

  const cached = await getCachedReport(req.userId, date);
  if (cached) return res.json(cached);

  const report = await buildReport(req.userId, date);
  await cacheReport(req.userId, date, report);
  res.json(report);
});
