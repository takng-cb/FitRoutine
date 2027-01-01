/**
 * スキーマ定義とマイグレーション。
 * user_version を見て差分だけ適用する。
 */

export const SCHEMA_VERSION = 2;

export const MIGRATIONS: Record<number, string> = {
  1: `
    CREATE TABLE IF NOT EXISTS daily_plans (
      date       TEXT PRIMARY KEY,
      preset_id  TEXT,
      confirmed  INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS plan_items (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      date        TEXT NOT NULL,
      time        TEXT,
      kind        TEXT NOT NULL,
      label       TEXT NOT NULL,
      workout_day TEXT,
      notify      INTEGER NOT NULL DEFAULT 1,
      done        INTEGER NOT NULL DEFAULT 0,
      done_at     TEXT,
      position    INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_plan_items_date ON plan_items(date);

    CREATE TABLE IF NOT EXISTS exercises (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL UNIQUE,
      workout_day TEXT NOT NULL,
      muscle      TEXT NOT NULL,
      step        REAL NOT NULL DEFAULT 5,
      per_hand    INTEGER NOT NULL DEFAULT 0,
      position    INTEGER NOT NULL DEFAULT 0,
      archived    INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS workout_logs (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      date        TEXT NOT NULL,
      exercise_id INTEGER NOT NULL REFERENCES exercises(id),
      set_no      INTEGER NOT NULL,
      weight      REAL NOT NULL,
      reps        INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_workout_logs_date ON workout_logs(date);
    CREATE INDEX IF NOT EXISTS idx_workout_logs_ex ON workout_logs(exercise_id, date);

    CREATE TABLE IF NOT EXISTS body_logs (
      date      TEXT PRIMARY KEY,
      weight    REAL,
      body_fat  REAL
    );

    CREATE TABLE IF NOT EXISTS meal_logs (
      id      INTEGER PRIMARY KEY AUTOINCREMENT,
      date    TEXT NOT NULL,
      slot    TEXT NOT NULL,
      name    TEXT NOT NULL,
      kcal    REAL NOT NULL DEFAULT 0,
      protein REAL NOT NULL DEFAULT 0,
      fat     REAL NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_meal_logs_date ON meal_logs(date);

    CREATE TABLE IF NOT EXISTS my_foods (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      name      TEXT NOT NULL UNIQUE,
      kcal      REAL NOT NULL DEFAULT 0,
      protein   REAL NOT NULL DEFAULT 0,
      fat       REAL NOT NULL DEFAULT 0,
      use_count INTEGER NOT NULL DEFAULT 0
    );
  `,
  /**
   * 習慣化カウントダウンを自己判定にする（2027-01-01 利用者と決定）。
   * NULL＝未回答、1＝できた、0＝できなかった。毎朝、前日の分を聞く
   */
  2: `
    ALTER TABLE daily_plans ADD COLUMN self_done INTEGER;
  `,
};
