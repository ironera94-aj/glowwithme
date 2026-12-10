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

  return db;
}
