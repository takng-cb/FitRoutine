import type { SQLiteDatabase } from 'expo-sqlite';
import type { Exercise, WorkoutDay, WorkoutLog } from '../types';

type ExerciseRow = {
  id: number;
  name: string;
  workout_day: string;
  muscle: string;
  step: number;
  per_hand: number;
  position: number;
  archived: number;
};

function toExercise(r: ExerciseRow): Exercise {
  return {
    id: r.id,
    name: r.name,
    workoutDay: r.workout_day as WorkoutDay,
    muscle: r.muscle,
    step: r.step,
    perHand: r.per_hand === 1,
    position: r.position,
    archived: r.archived === 1,
  };
}

export async function listExercises(
  db: SQLiteDatabase,
  day: WorkoutDay
): Promise<Exercise[]> {
  const rows = await db.getAllAsync<ExerciseRow>(
    'SELECT * FROM exercises WHERE workout_day = ? AND archived = 0 ORDER BY position',
    [day]
  );
  return rows.map(toExercise);
}

/** 直近に記録した日のセット一覧。初期値の提示に使う */
export async function lastSession(
  db: SQLiteDatabase,
  exerciseId: number,
  excludeDate: string
): Promise<{ date: string; sets: { weight: number; reps: number }[] } | null> {
  const last = await db.getFirstAsync<{ date: string }>(
    `SELECT date FROM workout_logs
     WHERE exercise_id = ? AND date <> ?
     ORDER BY date DESC LIMIT 1`,
    [exerciseId, excludeDate]
  );
  if (!last) return null;

  const sets = await db.getAllAsync<{ weight: number; reps: number }>(
    'SELECT weight, reps FROM workout_logs WHERE exercise_id = ? AND date = ? ORDER BY set_no',
    [exerciseId, last.date]
  );
  return { date: last.date, sets };
}

export async function setsOf(
  db: SQLiteDatabase,
  exerciseId: number,
  date: string
): Promise<WorkoutLog[]> {
  const rows = await db.getAllAsync<{
    id: number;
    date: string;
    exercise_id: number;
    set_no: number;
    weight: number;
    reps: number;
  }>(
    'SELECT * FROM workout_logs WHERE exercise_id = ? AND date = ? ORDER BY set_no',
    [exerciseId, date]
  );
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    exerciseId: r.exercise_id,
    setNo: r.set_no,
    weight: r.weight,
    reps: r.reps,
  }));
}

export async function addSet(
  db: SQLiteDatabase,
  date: string,
  exerciseId: number,
  weight: number,
  reps: number
): Promise<void> {
  const row = await db.getFirstAsync<{ m: number | null }>(
    'SELECT MAX(set_no) AS m FROM workout_logs WHERE exercise_id = ? AND date = ?',
    [exerciseId, date]
  );
  await db.runAsync(
    'INSERT INTO workout_logs (date, exercise_id, set_no, weight, reps) VALUES (?, ?, ?, ?, ?)',
    [date, exerciseId, (row?.m ?? 0) + 1, weight, reps]
  );
}

export async function deleteSet(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM workout_logs WHERE id = ?', [id]);
}

/** 最近の筋トレ。日付と分割ごとのセット数。新しい順 */
export async function recentSessions(
  db: SQLiteDatabase,
  limit: number
): Promise<{ date: string; day: WorkoutDay; sets: number }[]> {
  const rows = await db.getAllAsync<{ date: string; day: string; sets: number }>(
    `SELECT w.date AS date, e.workout_day AS day, COUNT(*) AS sets
     FROM workout_logs w JOIN exercises e ON e.id = w.exercise_id
     GROUP BY w.date, e.workout_day
     ORDER BY w.date DESC, e.workout_day
     LIMIT ?`,
    [limit]
  );
  return rows.map((r) => ({ date: r.date, day: r.day as WorkoutDay, sets: r.sets }));
}

/** 推定1RM（Epley式）。表示用 */
export function estimate1RM(weight: number, reps: number): number {
  if (reps <= 1) return weight;
  return Math.round(weight * (1 + reps / 30));
}

/** その日、その分割の種目のうち何種目を記録したか。今日の画面の「1 / 7 種目」に使う */
export async function dayProgress(
  db: SQLiteDatabase,
  date: string,
  day: WorkoutDay
): Promise<{ done: number; total: number }> {
  const total = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM exercises WHERE workout_day = ? AND archived = 0',
    [day]
  );
  const done = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(DISTINCT l.exercise_id) AS n FROM workout_logs l
     JOIN exercises e ON e.id = l.exercise_id
     WHERE l.date = ? AND e.workout_day = ? AND e.archived = 0`,
    [date, day]
  );
  return { done: done?.n ?? 0, total: total?.n ?? 0 };
}
