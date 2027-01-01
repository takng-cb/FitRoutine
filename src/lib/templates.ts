import type { SQLiteDatabase } from 'expo-sqlite';
import type { Exercise, WorkoutDay } from '../types';

/**
 * トレーニングのテンプレート（種目の組み合わせ）と、回す順番（2027-01-01 利用者の希望）。
 *
 * - テンプレートは position の順に回す。次にやるのは「最後に記録したテンプレートの次」。休んでも順番は飛ばない
 * - その日にすでに記録したテンプレートがあれば、その日はそのテンプレート
 * - 保存先は workout_templates / workout_template_exercises。記録には workout_logs.template_id を付ける
 * - 最初は Push / Pull / Legs（種目マスタの workout_day から作る）
 */
export interface WorkoutTemplate {
  id: number;
  name: string;
  note: string;
  position: number;
  exerciseCount: number;
}

const DEFAULTS: { day: WorkoutDay; name: string; note: string }[] = [
  { day: 'push', name: 'Push', note: '胸・肩・三頭' },
  { day: 'pull', name: 'Pull', note: '背中・二頭' },
  { day: 'legs', name: 'Legs', note: '脚・体幹' },
];

/**
 * テンプレートが1つも無ければ、Push / Pull / Legs を作り、種目と過去の記録をひも付ける。
 * 起動のたびに呼ぶ（マイグレーションと初期データの後）。2回目以降は何もしない
 */
export async function ensureTemplates(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM workout_templates');
  if ((row?.n ?? 0) > 0) return;
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < DEFAULTS.length; i++) {
      const d = DEFAULTS[i];
      const res = await db.runAsync(
        'INSERT INTO workout_templates (name, note, position) VALUES (?, ?, ?)',
        [d.name, d.note, i]
      );
      const id = res.lastInsertRowId;
      await db.runAsync(
        `INSERT INTO workout_template_exercises (template_id, exercise_id, position)
         SELECT ?, id, position FROM exercises WHERE workout_day = ? AND archived = 0`,
        [id, d.day]
      );
      // 過去の記録を、その種目の分割のテンプレートにひも付ける（回す順番を過去の記録から始めるため）
      await db.runAsync(
        `UPDATE workout_logs SET template_id = ?
         WHERE template_id IS NULL
           AND exercise_id IN (SELECT id FROM exercises WHERE workout_day = ?)`,
        [id, d.day]
      );
    }
  });
}

export async function listTemplates(db: SQLiteDatabase): Promise<WorkoutTemplate[]> {
  return db.getAllAsync<WorkoutTemplate>(
    `SELECT t.id, t.name, t.note, t.position,
            (SELECT COUNT(*) FROM workout_template_exercises x
               JOIN exercises e ON e.id = x.exercise_id
              WHERE x.template_id = t.id AND e.archived = 0) AS exerciseCount
     FROM workout_templates t WHERE t.archived = 0 ORDER BY t.position, t.id`
  );
}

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

/** テンプレートの種目（並び順） */
export async function templateExercises(db: SQLiteDatabase, templateId: number): Promise<Exercise[]> {
  const rows = await db.getAllAsync<ExerciseRow>(
    `SELECT e.* FROM workout_template_exercises x JOIN exercises e ON e.id = x.exercise_id
     WHERE x.template_id = ? AND e.archived = 0 ORDER BY x.position, e.id`,
    [templateId]
  );
  return rows.map(toExercise);
}

/** 全種目（テンプレートに種目を足すときの選択肢） */
export async function allExercises(db: SQLiteDatabase): Promise<Exercise[]> {
  const rows = await db.getAllAsync<ExerciseRow>(
    'SELECT * FROM exercises WHERE archived = 0 ORDER BY workout_day, position, id'
  );
  return rows.map(toExercise);
}

/** before より前に最後に記録したテンプレート（消したテンプレートは除く） */
export async function lastTemplateBefore(
  db: SQLiteDatabase,
  before: string
): Promise<{ id: number; date: string } | null> {
  const row = await db.getFirstAsync<{ id: number; date: string }>(
    `SELECT l.template_id AS id, l.date AS date FROM workout_logs l
     JOIN workout_templates t ON t.id = l.template_id AND t.archived = 0
     WHERE l.date < ? ORDER BY l.date DESC, l.id DESC LIMIT 1`,
    [before]
  );
  return row ?? null;
}

/** 回す順番で、そのテンプレートの次。最後の次は最初に戻る */
export function nextInRotation(list: WorkoutTemplate[], currentId: number | null): WorkoutTemplate | null {
  if (list.length === 0) return null;
  const i = list.findIndex((t) => t.id === currentId);
  return list[(i + 1) % list.length] ?? list[0];
}

/**
 * その日にやるテンプレート。その日に記録があればそれ、無ければ前回の次。
 * 前回と「この次」も返す（画面の「前回は ◯ の Push。この次は Legs」に使う）
 */
export async function templateForDate(
  db: SQLiteDatabase,
  date: string
): Promise<{
  today: WorkoutTemplate | null;
  last: { template: WorkoutTemplate; date: string } | null;
  next: WorkoutTemplate | null;
  all: WorkoutTemplate[];
}> {
  const all = await listTemplates(db);
  const logged = await db.getFirstAsync<{ id: number }>(
    `SELECT l.template_id AS id FROM workout_logs l
     JOIN workout_templates t ON t.id = l.template_id AND t.archived = 0
     WHERE l.date = ? ORDER BY l.id DESC LIMIT 1`,
    [date]
  );
  const lastRow = await lastTemplateBefore(db, date);
  const lastT = lastRow ? (all.find((t) => t.id === lastRow.id) ?? null) : null;
  const today = (logged && all.find((t) => t.id === logged.id)) || nextInRotation(all, lastT?.id ?? null);
  return {
    today,
    last: lastT && lastRow ? { template: lastT, date: lastRow.date } : null,
    next: today ? nextInRotation(all, today.id) : null,
    all,
  };
}

/** その日、そのテンプレートの種目のうち何種目を記録したか */
export async function templateProgress(
  db: SQLiteDatabase,
  date: string,
  templateId: number
): Promise<{ done: number; total: number }> {
  const total = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM workout_template_exercises x JOIN exercises e ON e.id = x.exercise_id
     WHERE x.template_id = ? AND e.archived = 0`,
    [templateId]
  );
  const done = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(DISTINCT l.exercise_id) AS n FROM workout_logs l
     JOIN workout_template_exercises x ON x.exercise_id = l.exercise_id AND x.template_id = ?
     WHERE l.date = ?`,
    [templateId, date]
  );
  return { done: done?.n ?? 0, total: total?.n ?? 0 };
}

// ---- 編集 ----

export async function createTemplate(db: SQLiteDatabase, name: string, note: string): Promise<number> {
  const max = await db.getFirstAsync<{ m: number | null }>('SELECT MAX(position) AS m FROM workout_templates');
  const res = await db.runAsync('INSERT INTO workout_templates (name, note, position) VALUES (?, ?, ?)', [
    name,
    note,
    (max?.m ?? -1) + 1,
  ]);
  return res.lastInsertRowId;
}

export async function updateTemplate(db: SQLiteDatabase, id: number, name: string, note: string): Promise<void> {
  await db.runAsync('UPDATE workout_templates SET name = ?, note = ? WHERE id = ?', [name, note, id]);
}

/** テンプレートを外す。過去の記録は残すので、行は消さずに隠す */
export async function archiveTemplate(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('UPDATE workout_templates SET archived = 1 WHERE id = ?', [id]);
}

/** 並び順を入れ替える（list は画面に出している順） */
export async function moveTemplate(
  db: SQLiteDatabase,
  list: WorkoutTemplate[],
  id: number,
  dir: -1 | 1
): Promise<void> {
  const i = list.findIndex((t) => t.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const order = [...list];
  [order[i], order[j]] = [order[j], order[i]];
  await db.withTransactionAsync(async () => {
    for (let k = 0; k < order.length; k++) {
      await db.runAsync('UPDATE workout_templates SET position = ? WHERE id = ?', [k, order[k].id]);
    }
  });
}

export async function addExerciseToTemplate(db: SQLiteDatabase, templateId: number, exerciseId: number): Promise<void> {
  const max = await db.getFirstAsync<{ m: number | null }>(
    'SELECT MAX(position) AS m FROM workout_template_exercises WHERE template_id = ?',
    [templateId]
  );
  await db.runAsync(
    'INSERT OR IGNORE INTO workout_template_exercises (template_id, exercise_id, position) VALUES (?, ?, ?)',
    [templateId, exerciseId, (max?.m ?? -1) + 1]
  );
}

export async function removeExerciseFromTemplate(
  db: SQLiteDatabase,
  templateId: number,
  exerciseId: number
): Promise<void> {
  await db.runAsync('DELETE FROM workout_template_exercises WHERE template_id = ? AND exercise_id = ?', [
    templateId,
    exerciseId,
  ]);
}

export async function moveExerciseInTemplate(
  db: SQLiteDatabase,
  templateId: number,
  list: Exercise[],
  exerciseId: number,
  dir: -1 | 1
): Promise<void> {
  const i = list.findIndex((e) => e.id === exerciseId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const order = [...list];
  [order[i], order[j]] = [order[j], order[i]];
  await db.withTransactionAsync(async () => {
    for (let k = 0; k < order.length; k++) {
      await db.runAsync(
        'UPDATE workout_template_exercises SET position = ? WHERE template_id = ? AND exercise_id = ?',
        [k, templateId, order[k].id]
      );
    }
  });
}

/**
 * 新しい種目を作る。マシンは5kg刻み、ダンベルは1kg刻みで片手の重さ（CLAUDE.md「重量の刻みは種目ごと」）。
 * workout_day は種目マスタの必須列なので、作ったテンプレートに近い分割を入れておく（表示には使わない）
 */
export async function createExercise(
  db: SQLiteDatabase,
  name: string,
  kind: 'machine' | 'dumbbell',
  muscle: string
): Promise<number> {
  const res = await db.runAsync(
    `INSERT INTO exercises (name, workout_day, muscle, step, per_hand, position)
     VALUES (?, 'push', ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM exercises))`,
    [name, muscle, kind === 'machine' ? 5 : 1, kind === 'machine' ? 0 : 1]
  );
  return res.lastInsertRowId;
}
