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
  reps: number,
  /** どのテンプレートで記録したか（回す順番の判定に使う） */
  templateId: number | null = null
): Promise<void> {
  const row = await db.getFirstAsync<{ m: number | null }>(
    'SELECT MAX(set_no) AS m FROM workout_logs WHERE exercise_id = ? AND date = ?',
    [exerciseId, date]
  );
  await db.runAsync(
    'INSERT INTO workout_logs (date, exercise_id, set_no, weight, reps, template_id) VALUES (?, ?, ?, ?, ?, ?)',
    [date, exerciseId, (row?.m ?? 0) + 1, weight, reps, templateId]
  );
}

export async function deleteSet(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM workout_logs WHERE id = ?', [id]);
}

/** 最近の筋トレ。日付とテンプレートごとのセット数。新しい順 */
export async function recentSessions(
  db: SQLiteDatabase,
  limit: number
): Promise<{ date: string; templateId: number | null; name: string; sets: number }[]> {
  return db.getAllAsync<{ date: string; templateId: number | null; name: string; sets: number }>(
    `SELECT w.date AS date, w.template_id AS templateId,
            COALESCE(t.name, 'テンプレートなし') AS name, COUNT(*) AS sets
     FROM workout_logs w LEFT JOIN workout_templates t ON t.id = w.template_id
     GROUP BY w.date, w.template_id
     ORDER BY w.date DESC, MAX(w.id) DESC
     LIMIT ?`,
    [limit]
  );
}

/** 推定1RM（Epley式）。表示用 */
export function estimate1RM(weight: number, reps: number): number {
  if (reps <= 1) return weight;
  return Math.round(weight * (1 + reps / 30));
}

