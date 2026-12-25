import express from 'express';
import { authRouter, requireAuth } from './auth.js';
import { readingsRouter } from './readings.js';
import { reportsRouter } from './reports.js';

export const app = express();
app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api/readings', requireAuth, readingsRouter);
app.use('/api/reports', requireAuth, reportsRouter);

app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: 'Something went wrong. Please try again.' });
});
