import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from './db.js';

export const authRouter = Router();

const session = (user) => ({
  token: jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '1d' }),
  user: { name: user.name, email: user.email },
});

const text = (value) => (typeof value === 'string' ? value.trim() : '');

authRouter.post('/register', async (req, res) => {
  const name = text(req.body?.name);
  const email = text(req.body?.email).toLowerCase();
  const password = req.body?.password;

  if (!name) return res.status(400).json({ error: 'Please enter your name.' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  // bcrypt only reads the first 72 bytes of a password
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ error: 'Password must be 8 to 72 characters.' });
  }

  const hash = await bcrypt.hash(password, 10);
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING RETURNING id, name, email`,
    [name, email, hash]
  );
  if (!rows[0]) return res.status(409).json({ error: 'This email is already registered.' });
  res.status(201).json(session(rows[0]));
});

authRouter.post('/login', async (req, res) => {
  const email = text(req.body?.email).toLowerCase();
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  const ok = rows[0] && (await bcrypt.compare(String(req.body?.password ?? ''), rows[0].password_hash));
  if (!ok) return res.status(401).json({ error: 'Wrong email or password.' });
  res.json(session(rows[0]));
});

export function requireAuth(req, res, next) {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    req.userId = jwt.verify(token, process.env.JWT_SECRET).userId;
    next();
  } catch {
    res.status(401).json({ error: 'Please log in again.' });
  }
}
