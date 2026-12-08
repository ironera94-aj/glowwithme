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
  return db;
}
