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

try {
  const email = (await question('Admin email: ')).toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.');

  const password = await hiddenQuestion('New admin password (8-72 characters): ');
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('Password must be 8 to 72 characters.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { rowCount } = await pool.query(
    "UPDATE users SET password_hash = $1 WHERE email = $2 AND role = 'admin'",
    [passwordHash, email]
  );
  if (!rowCount) throw new Error('No admin account found for that email.');
  console.log(`Password reset for admin ${email}.`);
} finally {
  await pool.end();
}
