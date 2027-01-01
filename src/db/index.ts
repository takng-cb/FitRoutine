import type { SQLiteDatabase } from 'expo-sqlite';
import { MIGRATIONS, SCHEMA_VERSION } from './schema';
import { ensureDayTemplates } from '../lib/dayTemplates';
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

  // 1つずつ、版の番号の書き込みと同じトランザクションで流す。途中でアプリが落ちても、
  // 次の起動で同じマイグレーションを2回流して（列の二重追加などで）起動できなくなることがない
  while (current < SCHEMA_VERSION) {
    const next = current + 1;
    const sql = MIGRATIONS[next];
    if (!sql) break;
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.execAsync(sql);
      await tx.execAsync(`PRAGMA user_version = ${next}`);
    });
    current = next;
  }
  await seedIfEmpty(db);
  await ensureTemplates(db);
  await ensureDayTemplates(db);
}
