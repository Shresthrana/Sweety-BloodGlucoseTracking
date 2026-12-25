import express from 'express';
import { authRouter, requireAuth, requireRole } from './auth.js';
import { adminRouter } from './admin.js';
import { doctorRouter } from './doctor.js';
import { readingsRouter } from './readings.js';
import { reportsRouter } from './reports.js';

export const app = express();
app.use(express.json());
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRouter);
app.use('/api/readings', requireAuth, requireRole('patient'), readingsRouter);
app.use('/api/reports', requireAuth, requireRole('patient'), reportsRouter);
app.use('/api/admin', requireAuth, requireRole('admin'), adminRouter);
app.use('/api/doctor', requireAuth, requireRole('doctor'), doctorRouter);

app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: 'Something went wrong. Please try again.' });
});
