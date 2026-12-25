import { Router } from 'express';
import { query } from './db.js';
import { isValidDate } from './dates.js';
import { buildReport } from './reports.js';
import { cacheReport, getCachedReport } from './reportCache.js';

export const doctorRouter = Router();

doctorRouter.get('/patients', async (req, res) => {
  const { rows } = await query(
    `SELECT u.id, u.name, u.email
     FROM doctor_patient_assignments a
     JOIN users u ON u.id = a.patient_id
     WHERE a.doctor_id = $1 AND u.role = 'patient'
     ORDER BY u.name`,
    [req.userId]
  );
  res.json(rows);
});

doctorRouter.get('/patients/:patientId/reports', async (req, res) => {
  const { patientId } = req.params;
  const { date } = req.query;
  if (!/^\d{1,9}$/.test(patientId)) return res.status(404).json({ error: 'Patient not found.' });
  if (!isValidDate(date)) return res.status(400).json({ error: 'Please choose a valid date.' });

  const { rowCount } = await query(
    `SELECT 1 FROM doctor_patient_assignments a
     JOIN users p ON p.id = a.patient_id AND p.role = 'patient'
     WHERE a.doctor_id = $1 AND a.patient_id = $2`,
    [req.userId, patientId]
  );
  if (!rowCount) return res.status(404).json({ error: 'Patient not found.' });

  const cached = await getCachedReport(patientId, date);
  if (cached) return res.json(cached);
  const report = await buildReport(Number(patientId), date);
  await cacheReport(patientId, date, report);
  res.json(report);
});
