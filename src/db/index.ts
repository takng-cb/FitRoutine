import type { SQLiteDatabase } from 'expo-sqlite';
import { MIGRATIONS, SCHEMA_VERSION } from './schema';
import { ensureTemplates } from '../lib/templates';
import { seedIfEmpty } from './seed';

export const DB_NAME = 'fitroutine.db';

/**
 * SQLiteProvider の onInit に渡す。
 * user_version を見て未適用のマイグレーションだけ流す。
 */
export async function migrateDb(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let current = row?.user_version ?? 0;

  while (current < SCHEMA_VERSION) {
    const next = current + 1;
    const sql = MIGRATIONS[next];
    if (!sql) break;
    await db.execAsync(sql);
    current = next;
  }

  await db.execAsync(`PRAGMA user_version = ${current}`);
  await seedIfEmpty(db);
  await ensureTemplates(db);
}
