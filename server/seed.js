import bcrypt from 'bcrypt';
import { pool, query } from './src/db.js';
import { reportRanges, today } from './src/dates.js';

const email = 'demo@sweety.test';
await query('DELETE FROM users WHERE email = $1', [email]);
const { rows } = await query(
  'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
  ['Demo User', email, await bcrypt.hash('demo1234', 10)]
);

// Every slot, from the start of last month up to today
const end = today('Asia/Kolkata');
const day = new Date(`${reportRanges(end).previousMonth.from}T00:00:00Z`);
const base = { morning_fasting: 100, after_breakfast: 150, after_lunch: 160, after_dinner: 145 };
while (day.toISOString().slice(0, 10) <= end) {
  for (const [slot, value] of Object.entries(base)) {
    await query('INSERT INTO readings (user_id, date, slot, value) VALUES ($1, $2, $3, $4)',
      [rows[0].id, day.toISOString().slice(0, 10), slot, value + Math.floor(Math.random() * 30) - 15]);
  }
  day.setUTCDate(day.getUTCDate() + 1);
}
await pool.end();
console.log(`Seeded. Log in with ${email} / demo1234`);
