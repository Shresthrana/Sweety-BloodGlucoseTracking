import { Router } from 'express';
import bcrypt from 'bcrypt';
import { query } from './db.js';

export const adminRouter = Router();

const text = (value) => (typeof value === 'string' ? value.trim() : '');

adminRouter.get('/overview', async (req, res) => {
  const [doctors, patients, assignments, reminders] = await Promise.all([
    query("SELECT id, name, email FROM users WHERE role = 'doctor' ORDER BY name"),
    query("SELECT id, name, email FROM users WHERE role = 'patient' ORDER BY name"),
    query(
      `SELECT a.doctor_id AS "doctorId", a.patient_id AS "patientId",
              d.name AS "doctorName", p.name AS "patientName"
       FROM doctor_patient_assignments a
       JOIN users d ON d.id = a.doctor_id
       JOIN users p ON p.id = a.patient_id
       ORDER BY d.name, p.name`
    ),
    query(
      `SELECT l.id, l.user_id AS "userId", u.name AS "patientName", l.date,
              l.reading_count AS "readingCount", l.logged_at AS "loggedAt"
       FROM daily_reminder_logs l JOIN users u ON u.id = l.user_id
       ORDER BY l.date DESC, u.name LIMIT 100`
    ),
  ]);
  res.json({
    doctors: doctors.rows,
    patients: patients.rows,
    assignments: assignments.rows,
    reminders: reminders.rows,
  });
});

adminRouter.post('/doctors', async (req, res) => {
  const name = text(req.body?.name);
  const email = text(req.body?.email).toLowerCase();
  const password = req.body?.password;
  if (!name) return res.status(400).json({ error: 'Please enter the doctor’s name.' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ error: 'Password must be 8 to 72 characters.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'doctor')
     ON CONFLICT (email) DO NOTHING
     RETURNING id, name, email, role`,
    [name, email, passwordHash]
  );
  if (!rows[0]) return res.status(409).json({ error: 'An account with this email already exists.' });
  res.status(201).json(rows[0]);
});

adminRouter.post('/assignments', async (req, res) => {
  const doctorId = Number(req.body?.doctorId);
  const patientId = Number(req.body?.patientId);
  if (!Number.isSafeInteger(doctorId) || doctorId < 1 || !Number.isSafeInteger(patientId) || patientId < 1) {
    return res.status(400).json({ error: 'Choose a valid doctor and patient.' });
  }

  const { rows } = await query(
    `SELECT
       EXISTS (SELECT 1 FROM users WHERE id = $1 AND role = 'doctor') AS doctor_exists,
       EXISTS (SELECT 1 FROM users WHERE id = $2 AND role = 'patient') AS patient_exists`,
    [doctorId, patientId]
  );
  if (!rows[0].doctor_exists || !rows[0].patient_exists) {
    return res.status(400).json({ error: 'Choose an existing doctor and patient.' });
  }

  const result = await query(
    `INSERT INTO doctor_patient_assignments (doctor_id, patient_id)
     VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING doctor_id`,
    [doctorId, patientId]
  );
  if (!result.rows[0]) return res.status(409).json({ error: 'This patient is already assigned to that doctor.' });
  res.status(201).json({ doctorId, patientId });
});

adminRouter.delete('/assignments/:doctorId/:patientId', async (req, res) => {
  const { doctorId, patientId } = req.params;
  if (!/^\d{1,9}$/.test(doctorId) || !/^\d{1,9}$/.test(patientId)) {
    return res.status(404).json({ error: 'Assignment not found.' });
  }
  const { rowCount } = await query(
    'DELETE FROM doctor_patient_assignments WHERE doctor_id = $1 AND patient_id = $2',
    [doctorId, patientId]
  );
  if (!rowCount) return res.status(404).json({ error: 'Assignment not found.' });
  res.status(204).end();
});
