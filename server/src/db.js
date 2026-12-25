import pg from 'pg';

// Keep DATE columns as 'YYYY-MM-DD' strings so time zones cannot shift them.
pg.types.setTypeParser(1082, (value) => value);

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
export const query = (text, params) => pool.query(text, params);
