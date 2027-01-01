import type { SQLiteDatabase } from 'expo-sqlite';
import { SCHEMA_VERSION } from '../db/schema';
import { today } from './date';

/**
 * データのバックアップ（2027-01-01 利用者の希望。記録はスマホの中にしか無いため）。
 * 全部の表を JSON の文字列にして、クリップボード経由で Google Keep や Drive に貼って残す。
 * ファイルに書き出す部品（expo-sharing など）は APK に入っておらず、足すと作り直しが要るので、コピー＆貼り付けにした
 */
const TABLES = [
  'settings',
  'daily_plans',
  'plan_items',
  'exercises',
  'workout_templates',
  'workout_template_exercises',
  'workout_logs',
  'body_logs',
  'my_foods',
  'meal_logs',
  'activity_logs',
] as const;

type Backup = {
  app: 'FitRoutine';
  schema: number;
  exportedOn: string;
  tables: Record<string, Record<string, unknown>[]>;
};

export async function exportData(db: SQLiteDatabase): Promise<{ text: string; rows: number }> {
  const tables: Backup['tables'] = {};
  let rows = 0;
  for (const t of TABLES) {
    tables[t] = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${t}`);
    rows += tables[t].length;
  }
  const data: Backup = { app: 'FitRoutine', schema: SCHEMA_VERSION, exportedOn: today(), tables };
  return { text: JSON.stringify(data), rows };
}

/** 貼り付けた文字列を確かめる。読み込める形なら中身の概要を返す */
export function inspectBackup(text: string): { ok: true; data: Backup; rows: number } | { ok: false; reason: string } {
  let data: Backup;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'バックアップの文字列ではありません（全部をコピーできているか確かめてください）' };
  }
  if (data?.app !== 'FitRoutine' || typeof data.tables !== 'object') {
    return { ok: false, reason: 'FitRoutine のバックアップではありません' };
  }
  if (data.schema > SCHEMA_VERSION) {
    return { ok: false, reason: 'アプリより新しい版のバックアップです。アプリを新しくしてから読み込んでください' };
  }
  const rows = Object.values(data.tables).reduce((a, r) => a + (Array.isArray(r) ? r.length : 0), 0);
  return { ok: true, data, rows };
}

/**
 * 読み込む。今のデータは全部消えて、バックアップの中身に置き換わる。
 * 1つのトランザクションで行うので、途中で失敗したら何も変わらない。
 * 古い版のバックアップで列が足りないときは、その列は既定値になる（今の表に無い列は捨てる）
 */
export async function importData(db: SQLiteDatabase, data: Backup): Promise<void> {
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const t of TABLES) {
      const cols = (await tx.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name);
      await tx.runAsync(`DELETE FROM ${t}`);
      for (const row of data.tables[t] ?? []) {
        const keys = Object.keys(row).filter((k) => cols.includes(k));
        if (keys.length === 0) continue;
        await tx.runAsync(
          `INSERT INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
          keys.map((k) => row[k] as string | number | null)
        );
      }
    }
  });
}
