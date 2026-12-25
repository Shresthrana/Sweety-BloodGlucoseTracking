import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import bcrypt from 'bcrypt';
import { pool } from './src/db.js';
import { hiddenQuestion } from './src/securePrompt.js';

async function question(prompt) {
  const terminal = createInterface({ input: stdin, output: stdout });
  try {
    return (await terminal.question(prompt)).trim();
  } finally {
    terminal.close();
  }
}

let client;
try {
  const name = await question('Admin name: ');
  const email = (await question('Admin email: ')).toLowerCase();
  const password = await hiddenQuestion('Admin password (8-72 characters): ');
  if (!name) throw new Error('Admin name is required.');
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.');
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('Password must be 8 to 72 characters.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  client = await pool.connect();
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock($1)', [738194]);
  const { rows: existing } = await client.query("SELECT EXISTS (SELECT 1 FROM users WHERE role = 'admin') AS has_admin");
  if (existing[0].exists) throw new Error('An admin account already exists; bootstrap is only for the first admin.');
  await client.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin')`,
    [name, email, passwordHash]
  );
  await client.query('COMMIT');
  console.log(`Admin account created for ${email}.`);
} catch (error) {
  if (client) await client.query('ROLLBACK');
  throw error;
} finally {
  if (client) client.release();
  await pool.end();
}
