import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

let db: Database<sqlite3.Database, sqlite3.Statement> | null = null;

async function getDb() {
  if (!db) {
    db = await open({
      filename: './dev.db',
      driver: sqlite3.Database,
    });
    console.log('✅ SQLite database connected');
  }
  return db;
}

export async function initDatabase() {
  const database = await getDb();

  await database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      full_name TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const columns: { name: string }[] = await database.all(`PRAGMA table_info(users)`);
  const hasPasswordColumn = columns.some((col) => col.name === 'password');
  const hasPasswordHashColumn = columns.some((col) => col.name === 'password_hash');

  if (hasPasswordColumn && !hasPasswordHashColumn) {
    await database.exec(`ALTER TABLE users ADD COLUMN password_hash TEXT`);
  }

  if (hasPasswordColumn) {
    const rows = await database.all(`SELECT id, password FROM users WHERE password_hash IS NULL OR password_hash = ''`);
    for (const row of rows as { id: number; password: string }[]) {
      if (row.password) {
        const hash = crypto.createHash('sha256').update(row.password).digest('hex');
        await database.run(`UPDATE users SET password_hash = ? WHERE id = ?`, [hash, row.id]);
      }
    }
  }
}

const pool = {
  query: async (text: string, params?: any[]) => {
    const database = await getDb();
    try {
      if (params && params.length > 0) {
        const result = await database.all(text, params);
        return { rows: result };
      } else {
        const result = await database.all(text);
        return { rows: result };
      }
    } catch (error) {
      console.error('SQLite query error:', error);
      throw error;
    }
  },
  
  connect: async (callback?: (err: Error | null, client?: any, release?: any) => void) => {
    const client = { release: () => {} };
    try {
      await getDb();
      if (callback) {
        callback(null, client, client.release);
      }
      return client;
    } catch (err) {
      if (callback) {
        callback(err as Error);
      }
      throw err;
    }
  }
};

export default pool;