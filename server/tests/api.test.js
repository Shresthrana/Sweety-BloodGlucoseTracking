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
const { createDailyReminderLogs } = await import('../src/reminderLogs.js');

let alice, bob, doctor, admin;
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
  doctor = await register('doctor@test.com');
  admin = await register('admin@test.com');
  await pool.query("UPDATE users SET role = 'doctor' WHERE email = 'doctor@test.com'");
  await pool.query("UPDATE users SET role = 'admin' WHERE email = 'admin@test.com'");
  await pool.query(
    `INSERT INTO doctor_patient_assignments (doctor_id, patient_id)
     SELECT d.id, p.id FROM users d, users p
     WHERE d.email = 'doctor@test.com' AND p.email = 'alice@test.com'`
  );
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

    const page = await request(app).get('/api/readings?page=2&limit=2').auth(alice, { type: 'bearer' });
    expect(page.body).toMatchObject({ page: 2, limit: 2, total: 4, totalPages: 2 });
    expect(page.body.items).toHaveLength(2);
    expect((await request(app).get('/api/readings?page=0').auth(alice, { type: 'bearer' })).status).toBe(400);
    expect((await request(app).get('/api/readings?limit=101').auth(alice, { type: 'bearer' })).status).toBe(400);
  });

  it('keeps users apart', async () => {
    const list = await request(app).get('/api/readings').auth(bob, { type: 'bearer' });
    expect(list.body.items).toEqual([]);
    const del = await request(app).delete('/api/readings/1').auth(bob, { type: 'bearer' });
    expect(del.status).toBe(404);
  });

  it('prevents public signups from choosing privileged roles', async () => {
    const response = await request(app).post('/api/auth/register')
      .send({ name: 'Pretend doctor', email: 'pretend-doctor@test.com', password: 'password123', role: 'doctor' });
    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('patient');
  });

  it('restricts admin and doctor routes and reports to assigned patients', async () => {
    expect((await request(app).get('/api/admin/overview').auth(alice, { type: 'bearer' })).status).toBe(403);
    expect((await request(app).get('/api/admin/overview').auth(admin, { type: 'bearer' })).status).toBe(200);
    expect((await request(app).get('/api/readings').auth(doctor, { type: 'bearer' })).status).toBe(403);
    const patients = await request(app).get('/api/doctor/patients').auth(doctor, { type: 'bearer' });
    expect(patients.body).toHaveLength(1);
    expect(patients.body[0].email).toBe('alice@test.com');
    const patient = await pool.query("SELECT id FROM users WHERE email = 'alice@test.com'");
    const report = await request(app)
      .get(`/api/doctor/patients/${patient.rows[0].id}/reports?date=2026-10-15`)
      .auth(doctor, { type: 'bearer' });
    expect(report.status).toBe(200);
    expect((await request(app).get('/api/doctor/patients/999/reports?date=2026-10-15').auth(doctor, { type: 'bearer' })).status).toBe(404);
  });

  it('allows admins to create doctors and assign patients', async () => {
    const created = await request(app).post('/api/admin/doctors').auth(admin, { type: 'bearer' })
      .send({ name: 'New Doctor', email: 'new-doctor@test.com', password: 'password123' });
    expect(created.status).toBe(201);
    expect(created.body.role).toBe('doctor');

    const patient = await pool.query("SELECT id FROM users WHERE email = 'bob@test.com'");
    const assignment = await request(app).post('/api/admin/assignments').auth(admin, { type: 'bearer' })
      .send({ doctorId: created.body.id, patientId: patient.rows[0].id });
    expect(assignment.status).toBe(201);
    expect((await request(app).delete(
      `/api/admin/assignments/${created.body.id}/${patient.rows[0].id}`
    ).auth(admin, { type: 'bearer' })).status).toBe(204);
  });

  it('records daily reminder logs only for patients below four readings', async () => {
    const fullPatient = await request(app).post('/api/auth/register')
      .send({ name: 'Full Patient', email: 'full@test.com', password: 'password123' });
    const { rows: patientRows } = await pool.query("SELECT id FROM users WHERE email = 'full@test.com'");
    const { rows: todayRows } = await pool.query("SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS date");
    const slots = ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner'];
    for (const [index, slot] of slots.entries()) {
      await pool.query(
        'INSERT INTO readings (user_id, date, slot, value) VALUES ($1, $2, $3, $4)',
        [patientRows[0].id, todayRows[0].date, slot, 100 + index]
      );
    }

    const firstRun = await createDailyReminderLogs();
    expect(firstRun.some((row) => row.user_id === patientRows[0].id)).toBe(false);
    expect(await createDailyReminderLogs()).toEqual([]);
    expect(fullPatient.body.user.role).toBe('patient');
  });
});

describe('reports', () => {
  it('summarises the day', async () => {
    const res = await request(app).get('/api/reports?date=2026-10-15').auth(alice, { type: 'bearer' });
    expect(res.body.daily).toMatchObject({ count: 4, highest: 151, lowest: 90, average: 120.3 });
    expect(res.body.previousMonth.count).toBe(0);
    expect(res.body.monthlyTrend).toEqual([{ date: '2026-10-15', average: 120.3 }]);
  });

  it('handles January and leap years', () => {
    expect(reportRanges('2027-01-10').previousMonth).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(reportRanges('2028-03-05').previousMonth).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });
});
