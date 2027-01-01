/**
 * スキーマ定義とマイグレーション。
 * user_version を見て差分だけ適用する。
 */

export const SCHEMA_VERSION = 9;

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
  /**
   * 食事を予定の項目にする（2027-01-01 利用者の指摘「記録欄から入力するのが微妙。予定の各項目を押したら記録できるべき」）。
   * meal_slot は食事項目の区分（breakfast / lunch / dinner / snack）。
   * すでに作られている今日以降の予定にも、朝食・昼食・夕食を足す（通知はなし）。夕食は、時刻のあるジムの日は 21:30、それ以外は 20:15
   */
  3: `
    ALTER TABLE plan_items ADD COLUMN meal_slot TEXT;
    WITH targets AS MATERIALIZED (
      SELECT d.date,
             EXISTS (SELECT 1 FROM plan_items g WHERE g.date = d.date AND g.kind = 'gym' AND g.time IS NOT NULL) AS gym
      FROM daily_plans d
      WHERE d.date >= date('now', 'localtime')
        AND NOT EXISTS (SELECT 1 FROM plan_items p WHERE p.date = d.date AND p.kind = 'meal')
    )
    INSERT INTO plan_items (date, time, kind, label, notify, position, meal_slot)
    SELECT date, '08:20', 'meal', '朝食', 0, 100, 'breakfast' FROM targets
    UNION ALL
    SELECT date, '12:00', 'meal', '昼食', 0, 101, 'lunch' FROM targets
    UNION ALL
    SELECT date, CASE WHEN gym THEN '21:30' ELSE '20:15' END, 'meal', '夕食', 0, 102, 'dinner' FROM targets;
  `,
  /**
   * トレーニングのテンプレート（2027-01-01 利用者の希望「テンプレートを作って、順番に回せるようにする」）。
   * テンプレート＝種目の組み合わせ。position の順に回し、次にやるのは最後に記録したテンプレートの次。
   * workout_logs.template_id は、どのテンプレートで記録したか（回す順番の判定に使う）。
   * 最初の Push / Pull / Legs と過去の記録のひも付けは、初期データの後に src/lib/templates.ts の ensureTemplates が行う
   * （初回起動ではこの時点で種目がまだ無いため）。今日以降の予定の「ジム（Push）」などは「ジム」に直す
   */
  4: `
    CREATE TABLE IF NOT EXISTS workout_templates (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      name      TEXT NOT NULL,
      note      TEXT NOT NULL DEFAULT '',
      position  INTEGER NOT NULL DEFAULT 0,
      archived  INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS workout_template_exercises (
      template_id INTEGER NOT NULL REFERENCES workout_templates(id),
      exercise_id INTEGER NOT NULL REFERENCES exercises(id),
      position    INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (template_id, exercise_id)
    );
    ALTER TABLE workout_logs ADD COLUMN template_id INTEGER;
    UPDATE plan_items SET label = 'ジム'
     WHERE kind = 'gym' AND label IN ('ジム（Push）', 'ジム（Pull）', 'ジム（Legs）')
       AND date >= date('now', 'localtime');
  `,
  /**
   * 炭水化物（2027-01-01 利用者の希望）。NULL＝不明（以前の記録、炭水化物の無い Gem の答え）。
   * 初期データの「よく食べるもの」には一般的な値（目安）を入れ、それから記録した過去の食事にも同じ値を入れる
   */
  5: `
    ALTER TABLE meal_logs ADD COLUMN carbs REAL;
    ALTER TABLE my_foods ADD COLUMN carbs REAL;
    UPDATE my_foods SET carbs = CASE name
        WHEN 'サラダチキン 1個' THEN 0.5
        WHEN '納豆 1パック' THEN 5.5
        WHEN '豆腐 半丁(150g)' THEN 2.5
        WHEN 'ご飯 150g' THEN 55.7
        WHEN 'ご飯 200g' THEN 74.2
        WHEN '卵 1個' THEN 0.2
        WHEN 'ピザトースト(6枚切り)' THEN 28
        WHEN 'プロテイン 1杯' THEN 3
        WHEN '鶏むね肉 100g' THEN 0
        WHEN '春雨スープ' THEN 17
      END
     WHERE carbs IS NULL AND name IN ('サラダチキン 1個', '納豆 1パック', '豆腐 半丁(150g)', 'ご飯 150g', 'ご飯 200g', '卵 1個', 'ピザトースト(6枚切り)', 'プロテイン 1杯', '鶏むね肉 100g', '春雨スープ');
    UPDATE meal_logs SET carbs = (SELECT f.carbs FROM my_foods f WHERE f.name = meal_logs.name)
     WHERE carbs IS NULL;
  `,
  /**
   * 予定の項目ごとの記録（2027-01-01 利用者の指摘「フィットボクシングなどが記録できない」）。
   * session（フィットボクシング＝分と消費 kcal、ストレッチ＝分）と tally（ケーゲル＝セット数）の保存先。
   * 1つの予定の項目に1行（plan_item_id で上書き）。予定の項目を消しても記録は残す（kind と date で読める）
   */
  6: `
    CREATE TABLE IF NOT EXISTS activity_logs (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      date         TEXT NOT NULL,
      plan_item_id INTEGER UNIQUE,
      kind         TEXT NOT NULL,
      minutes      REAL,
      kcal         REAL,
      count        INTEGER,
      note         TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_activity_logs_date ON activity_logs(date);
  `,
  /**
   * 設定（2027-01-01）。キーと値（JSON の文字列）。目標カロリーと体の情報、Gem の URL など。
   * 値が無いキーはコードの既定値を使う
   */
  7: `
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `,
  /**
   * 朝の所作に「体重を測る」を入れる（2027-01-01）。すでに作られている今日以降の予定にも足す（通知なし）
   */
  8: `
    INSERT INTO plan_items (date, time, kind, label, notify, position)
    SELECT d.date, '07:35', 'weigh', '体重を測る', 0, 99
    FROM daily_plans d
    WHERE d.date >= date('now', 'localtime')
      AND EXISTS (SELECT 1 FROM plan_items r WHERE r.date = d.date AND r.kind = 'routine')
      AND NOT EXISTS (SELECT 1 FROM plan_items p WHERE p.date = d.date AND p.kind = 'weigh');
  `,
  /**
   * 曜日ごとの標準の予定をアプリで直せるようにする（2027-01-01 利用者の希望。以前は src/constants/schedule.ts に固定）。
   * 中身は初回に schedule.ts の TEMPLATES から入れる（src/lib/dayTemplates.ts の ensureDayTemplates）。
   * 直した内容は、これから作られる日から効く（すでに作られた日の予定は変えない）
   */
  9: `
    CREATE TABLE IF NOT EXISTS day_templates (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      dow         INTEGER NOT NULL,
      time        TEXT,
      kind        TEXT NOT NULL,
      label       TEXT NOT NULL,
      workout_day TEXT,
      meal_slot   TEXT,
      notify      INTEGER NOT NULL DEFAULT 1,
      position    INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_day_templates_dow ON day_templates(dow);
  `,
};
