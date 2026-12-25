import { Router } from 'express';
import { query } from './db.js';
import { isValidDate, today } from './dates.js';
import { invalidateUserReports } from './reportCache.js';

export const readingsRouter = Router();

const SLOTS = {
  morning_fasting: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};
const DUPLICATE = (slot) => `You already have an ${SLOTS[slot]} reading for this date.`.replace('an Morning', 'a Morning');

/** Returns an error message, or null when the reading is allowed. */
async function validate({ date, slot, value }, userId, timeZone, id = 0) {
  if (value === undefined || value === null || value === '') return 'Please enter a glucose value.';
  const number = Number(value);
  if (!Number.isInteger(number) || number < 40 || number > 600) return 'Value must be between 40 and 600 mg/dl.';
  if (!isValidDate(date)) return 'Please choose a valid date.';
  if (date > today(timeZone)) return 'Date cannot be in the future.';
  if (!Object.hasOwn(SLOTS, slot)) return 'Please choose a time slot.';

  const { rows } = await query(
    'SELECT slot FROM readings WHERE user_id = $1 AND date = $2 AND id <> $3',
    [userId, date, id]
  );
  if (rows.length >= 4) return 'You can add only 4 readings per day.';
  if (rows.some((row) => row.slot === slot)) return DUPLICATE(slot);
  return null;
}

async function save(req, res, id) {
  const body = req.body ?? {};
  const error = await validate(body, req.userId, req.get('X-Timezone'), id);
  if (error) return res.status(400).json({ error });

  const params = [req.userId, body.date, body.slot, Number(body.value)];
  const sql = id
    ? 'UPDATE readings SET date = $2, slot = $3, value = $4 WHERE user_id = $1 AND id = $5 RETURNING id, date, slot, value'
    : 'INSERT INTO readings (user_id, date, slot, value) VALUES ($1, $2, $3, $4) RETURNING id, date, slot, value';
  try {
    const { rows } = await query(sql, id ? [...params, id] : params);
    await invalidateUserReports(req.userId);
    res.status(id ? 200 : 201).json(rows[0]);
  } catch (err) {
    // Two requests can pass validation together; the unique constraint catches that
    if (err.code === '23505') return res.status(400).json({ error: DUPLICATE(body.slot) });
    throw err;
  }
}

const notFound = (res) => res.status(404).json({ error: 'Reading not found.' });

async function ownsReading(userId, id) {
  if (!/^\d{1,9}$/.test(id)) return false;
  const { rowCount } = await query('SELECT 1 FROM readings WHERE id = $1 AND user_id = $2', [id, userId]);
  return rowCount > 0;
}

readingsRouter.get('/', async (req, res) => {
  const page = parsePositiveInteger(req.query.page, 1, 1000000);
  const limit = parsePositiveInteger(req.query.limit, 20, 100);
  if (!page || !limit) return res.status(400).json({ error: 'Page must be positive and limit must be between 1 and 100.' });

  const { rows: countRows } = await query(
    'SELECT COUNT(*)::int AS total FROM readings WHERE user_id = $1',
    [req.userId]
  );
  const total = countRows[0].total;
  const totalPages = Math.ceil(total / limit);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const { rows } = await query(
    `SELECT id, date, slot, value FROM readings WHERE user_id = $1
     ORDER BY date DESC, array_position(ARRAY['morning_fasting','after_breakfast','after_lunch','after_dinner'], slot)
     LIMIT $2 OFFSET $3`,
    [req.userId, limit, (currentPage - 1) * limit]
  );
  res.json({ items: rows, page: currentPage, limit, total, totalPages });
});

readingsRouter.post('/', (req, res) => save(req, res));

readingsRouter.put('/:id', async (req, res) => {
  if (!(await ownsReading(req.userId, req.params.id))) return notFound(res);
  await save(req, res, Number(req.params.id));
});

readingsRouter.delete('/:id', async (req, res) => {
  if (!(await ownsReading(req.userId, req.params.id))) return notFound(res);
  await query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [req.params.id, req.userId]);
  await invalidateUserReports(req.userId);
  res.status(204).end();
});

function parsePositiveInteger(value, defaultValue, maximum) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^\d{1,7}$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 && number <= maximum ? number : null;
}
