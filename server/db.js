import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function initDatabase(dbPath = path.resolve(process.cwd(), 'server', 'data', 'chat.sqlite')) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  const migrationPath = path.resolve(process.cwd(), 'server', 'migrations', '001_chat_schema.sql');
  const schemaSql = fs.readFileSync(migrationPath, 'utf8');
  db.exec(schemaSql);

  const cols = db.prepare('PRAGMA table_info(support_conversations)').all().map((c) => c.name);
  if (!cols.includes('category')) {
    db.exec("ALTER TABLE support_conversations ADD COLUMN category TEXT NOT NULL DEFAULT 'General PCOS Support'");
  }
  if (!cols.includes('workflow_stage')) {
    db.exec("ALTER TABLE support_conversations ADD COLUMN workflow_stage TEXT NOT NULL DEFAULT 'New Request'");
  }

  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('username')) {
    db.exec('ALTER TABLE users ADD COLUMN username TEXT');
  }
  if (!userCols.includes('password_salt')) {
    db.exec('ALTER TABLE users ADD COLUMN password_salt TEXT');
  }
  if (!userCols.includes('password_hash')) {
    db.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
  }
  if (!userCols.includes('age')) {
    db.exec("ALTER TABLE users ADD COLUMN age TEXT DEFAULT ''");
  }
  if (!userCols.includes('height_cm')) {
    db.exec("ALTER TABLE users ADD COLUMN height_cm TEXT DEFAULT ''");
  }
  if (!userCols.includes('weight_kg')) {
    db.exec("ALTER TABLE users ADD COLUMN weight_kg TEXT DEFAULT ''");
  }
  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique ON users(LOWER(username)) WHERE username IS NOT NULL'
  );

  return db;
}
