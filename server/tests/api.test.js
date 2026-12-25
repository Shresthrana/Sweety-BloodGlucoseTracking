import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

try { process.loadEnvFile(new URL('../../.env', import.meta.url)); } catch {}
if (!process.env.TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET ||= 'test-secret';

const { app } = await import('../src/app.js');
const { pool } = await import('../src/db.js');
const { reportRanges } = await import('../src/dates.js');

let alice, bob;
const register = async (email) =>
  (await request(app).post('/api/auth/register').send({ name: 'T', email, password: 'password123' })).body.token;
const add = (token, body) =>
  request(app).post('/api/readings').auth(token, { type: 'bearer' })
    .send({ date: '2026-10-15', slot: 'after_lunch', value: 120, ...body });

beforeAll(async () => {
  await pool.query(await readFile(new URL('../src/schema.sql', import.meta.url), 'utf8'));
  await pool.query('TRUNCATE users, readings RESTART IDENTITY CASCADE');
  alice = await register('alice@test.com');
  bob = await register('bob@test.com');
});
afterAll(() => pool.end());

describe('readings', () => {
  it('validates value and date', async () => {
    expect((await add(alice, { value: '' })).body.error).toBe('Please enter a glucose value.');
    for (const value of [39, 601, 100.5]) {
      expect((await add(alice, { value })).body.error).toBe('Value must be between 40 and 600 mg/dl.');
    }
    expect((await add(alice, { date: '2999-01-01' })).body.error).toBe('Date cannot be in the future.');
  });

  it('enforces one per slot and four per day', async () => {
    expect((await add(alice, { value: 100 })).status).toBe(201);
    expect((await add(alice)).body.error).toBe('You already have an After lunch reading for this date.');
    await add(alice, { slot: 'morning_fasting', value: 90 });
    await add(alice, { slot: 'after_breakfast', value: 140 });
    await add(alice, { slot: 'after_dinner', value: 151 });
    expect((await add(alice)).body.error).toBe('You can add only 4 readings per day.');
  });

  it('keeps users apart', async () => {
    const list = await request(app).get('/api/readings').auth(bob, { type: 'bearer' });
    expect(list.body).toEqual([]);
    const del = await request(app).delete('/api/readings/1').auth(bob, { type: 'bearer' });
    expect(del.status).toBe(404);
  });
});

describe('reports', () => {
  it('summarises the day', async () => {
    const res = await request(app).get('/api/reports?date=2026-10-15').auth(alice, { type: 'bearer' });
    expect(res.body.daily).toMatchObject({ count: 4, highest: 151, lowest: 90, average: 120.3 });
    expect(res.body.previousMonth.count).toBe(0);
  });

  it('handles January and leap years', () => {
    expect(reportRanges('2027-01-10').previousMonth).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(reportRanges('2028-03-05').previousMonth).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });
});
