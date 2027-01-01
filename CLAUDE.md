# FitRoutine 開発メモ

個人用アプリ。前日に翌日の行動を決め、通知に従って実行し、記録を1箇所に集約する。

要件定義: https://claude.ai/artifact/VJ7iqgnsaL6jTdyYqHxfJQ

## 現在地

Phase 1 の雛形まで実装済み。型チェックとAndroidバンドル（`npx expo export`）は通過確認済み。
まだ実機でもエミュレータでも起動していない。**動作確認が次の一歩**。

## 技術構成

- Expo SDK 58 / React Native 0.88 / expo-router
- expo-sqlite（ローカルDB、サーバーなし）
- expo-notifications（ローカル通知。Androidの正確なアラームを使う）
- 対象は Android のみ（Pixel）。iOS は考慮しない
- 依存は `bundledNativeModules.json` に合わせて整合済み。`react-dom` は 19.3.0 固定（react との peer 衝突回避）

## 構成

```
app/_layout.tsx          SQLiteProvider + 通知権限の初期化
app/(tabs)/index.tsx     今日の予定、完了チェック、連続日数
app/(tabs)/tomorrow.tsx  翌日の予定、プリセット適用、確定で通知セット
app/(tabs)/logs.tsx      体重・体脂肪、食事記録
app/workout/[date].tsx   種目別の筋トレ記録（前回値を初期表示、±ボタン）
src/db/                  スキーマ、マイグレーション、シード
src/domain/              Domain と Activity の宣言（下の「設計の考え方」）
src/lib/plans.ts         テンプレート→日次プラン生成、プリセット適用
src/lib/notifications.ts 通知のスケジュールと取り消し
src/constants/schedule.ts 曜日テンプレートと4プリセット（通常/出張/休息日/休日）
```

## 利用者の生活リズム（時刻設定の根拠）

`src/constants/schedule.ts` の時刻はこの前提で決めてある。変えるときはここを見ること。

- 7:30 起床 / 0:30 就寝（睡眠6〜7時間。これ以上削らない）
- ほぼ在宅勤務、1日10時間（9:00始業・休憩1時間・20:00終業を仮定）
- 昼休みは昼食と20分の昼寝に使う。**運動は入れない**
- ジムは徒歩20分。往復40分が有酸素を兼ねる

だから各時刻はこうなっている。

| 時刻 | 根拠 |
| --- | --- |
| 7:45 フィットボクシング | 会議にも残業にも潰されない唯一の枠 |
| 20:05 ジム | 終業直後。過去に22時台は定着しなかった |
| 23:00 翌日の予定決め | 入浴前。まだ判断力がある時間 |

**最低ライン（就寝前のフィットボクシング10分）は飾りではない。** 利用者は「完璧を
目指すと続かない」自覚があり、1日空くと数週間空くパターンを繰り返している。
連鎖を切らさない仕組みが機能の中心にある。連続日数の表示も同じ理由。

## 設計の決定事項

- **テンプレートと日次プランを分離**。曜日テンプレートから `daily_plans` を生成し、生成後は個別編集できる
- プリセットを当てるとその日の `plan_items` が丸ごと差し替わる
- 通知は「明日」画面で確定したときに一括スケジュール。項目を変えたら貼り直す
- 起床アラーム（7:30）はアプリではなくスマートウォッチの目覚まし機能を使う。アプリ通知では起こせない
- 食事は食品DBを持たず、`my_foods` にタップ登録する方式。利用者の食事が10品程度で固定されているため
- 重量の刻みは種目ごと（ジムのマシンは5kg刻み、ダンベルは1〜2.5kg）

## 設計の考え方（Domain / Activity / 4つの部品）

2027-01-01 に利用者と合意した語彙。**新しい機能はこの語彙で考え、この形で足す。**

```
Domain（領域）      fitness / lifelog / routine   ← 滅多に増えない
 └ Activity（活動）  筋トレ、ケーゲル、体重、食事… ← 増えてよい
     ├ Plan      予定への出方  … 予定に並ぶか / 色 / 導線の文言
     ├ Recorder  記録の入れ方  … check / tally / sets / measure / entries
     ├ Guide     やり方の提示  … form / tempo / none
     └ Trend     推移の見せ方  … streak / line / volume / none
```

- 宣言は `src/domain/activities.ts` の1か所。画面は `activityOf(kind)` で宣言を読み、
  **`kind === 'gym'` のような分岐を画面に書かない**
- `ItemKind` を足したら宣言が必要。漏れると `satisfies` で型チェックが落ちる
- 予定に並ぶ活動のキーは `plan_items.kind` に保存されるので、既存のキーは変えない

| Domain | 表示名 | 入るもの |
| --- | --- | --- |
| `fitness` | フィットネス | からだを動かすもの（筋トレ、フィットボクシング、ケーゲル、ストレッチ。将来ランニング、ゴルフ） |
| `lifelog` | ライフログ | からだを測るもの（体重、体脂肪、食事） |
| `routine` | 生活 | 所作（カーテン、水、着替え、翌日の予定決め） |

決めたこと:

- **フォームが要る運動（筋トレ）と要らない運動（ランニング、ゴルフ）は同じ `fitness`**。
  違いは Guide（form / none）と Recorder（sets / measure）の値で表す。Domain を分けると、
  新しい運動をどちらに入れるか毎回迷うため
- **ケーゲルの Guide は `tempo`**。動きが外から見えないので、図ではなく締める/緩めるのテンポで誘導する
- **仕事は「時間管理」に絞る**（2027-01-01 利用者回答）。タスク管理は別の場所で一本化しているので、
  タスクは持ち込まない。何を管理するか（始業・終業の打刻／勤務時間の推移／集中ブロックのリマインド）の
  詳細は未定。Domain を `work` として立てるか、`routine` / `lifelog` の活動として足すかも未定
- **フォーム図は自作する**（購入しない）。SVG で描き、スマホは `react-native-svg` で表示する。
  ウォッチに出す場合は同じ原画からフレーム画像を書き出す（1つの原画から両方に使う）
- 保存先のテーブルは今のまま（`workout_logs` / `body_logs` / `meal_logs`）。汎用テーブルへの統合は、
  `measure` の種類が3つ目まで増えたら検討する

現状、画面が実装しているのは Recorder の `check` と `sets` だけ。`tally`、Guide、Trend の `line`・`volume`
は宣言のみ。未実装の Recorder は完了チェックとして振る舞う。

## 利用者の環境（ウォッチ）

**HUAWEI WATCH GT Cyber**（2022年モデル、軽量OS）を常用している。設計上の前提になる。

- アプリの通知は Android の通知としてウォッチに**転送される**。HUAWEI Health 側で
  FitRoutine の通知転送を ON にする必要がある
- **訂正（2027-01-01 調査）**：以前ここに「ウォッチ側に入れるアプリは作れない」と書いていたが、
  作れる可能性が高い。HarmonyOS の Lite Wearable 向け JS アプリを DevEco Studio で作り、
  スマホの DevEco Assistant 経由でウォッチに入れる方法がある（HUAWEI 開発者アカウントと、
  ウォッチの UDID を登録した個人用署名が必要）。Wear Engine の対応機種に GT Cyber が載っている。
  **ただし GT Cyber 実機での動作報告は見つけられていない。要検証**
  - ウォッチアプリは**別のコードベース**（Expo / React Native ではない）。宣言（`src/domain/`）を
    共有したいなら JSON に書き出して渡す形になる
  - スマホとの同期には Wear Engine が要る。Android 側はネイティブ SDK なので、Expo では
    独自のネイティブモジュールが必要になり、HUAWEI への権限申請もある。**同期なしの単体動作なら不要**
- 転送されるのは「通知」であって「アラーム」ではない。振動で気づけるが、寝ている人は起こせない。
  だから**起床の 7:30 だけはウォッチ本体の目覚まし機能**を使う。アプリでは担当しない
- ウォッチに元からある機能と役割が重複しないようにする
  - 座りすぎリマインダー（1時間ごと）→ ウォッチの標準機能を使う。アプリでは実装しない
  - 睡眠・血中酸素（SpO2）の記録 → ウォッチ側。アプリでは記録しない
  - 心拍モニター → フィットボクシングの強度（目標 110〜130bpm）確認に使う。アプリでは測らない
- Phase 4 の Health Connect 連携は、**HUAWEI Health が Health Connect に対応しているか未確認**。
  着手前にそこから調べること。対応していなければ Phase 4 は成立しない

## 未実装

1. **予定の自由な組み換え**。テンプレートがベースで、その日だけ自由に変えられるようにする
   （項目の追加・時刻変更・並べ替え）。DB 側の `addItem` / `updateItemTime` は `src/lib/plans.ts` に
   既にあり、UI が無いだけ。出張先でジムが使える日に1項目足す操作ができない
2. **Trend `line`**：体重・体脂肪のグラフ（旧 Phase 2）。`movingAverage()` は `src/lib/date.ts` にあるが未使用。
   `react-native-svg` は PR #1 で追加済み（最初の APK に含める）
3. **Guide `form`**：筋トレのフォーム図。**Guide `tempo`**：ケーゲル・ストレッチのテンポ誘導。
   React Native 標準の `Animated` と、`react-native-reanimated`（PR #1 で 4.7.1 に固定して明示）が使える。
   どちらも追加のネイティブ依存なし。振動（`expo-haptics`）や Lottie を使う場合は新しいネイティブ依存になる。
   フォーム図は自作（上の「決めたこと」）
4. 筋トレ記録への入口。今は「今日」のジム行からしか開けないので、ジムの予定が無い日（火・木・日）は
   過去の記録も見られず、予定外の記録もできない
5. Recorder `tally`（ケーゲルのセット数）
6. Claude API による週次レビュー生成（Phase 3）
7. Health Connect 連携（Phase 4）
8. **ウォッチアプリ**（トレーニングのカウント、フォームのアニメーション）。下の「利用者の環境（ウォッチ）」参照。
   最初の一歩は、GT Cyber の実機に最小のアプリを入れられるかの検証

優先度は 1 が最も高い。

## ビルド

```
npm install
npm install -g eas-cli
npx eas login
npx eas build -p android --profile preview   # APK が出る
```

`build-apk.bat` が同じ内容をまとめてある。

**注意**: 一部の実行環境では `api.expo.dev` がブロックされており、`npx expo install --fix` と
`eas build` が動かない。その場合は `node_modules/expo/bundledNativeModules.json` を読んで
package.json を手で合わせる（すでに実施済み）。

## 端末側の設定（インストール後）

1. 通知の許可
2. 設定 → アプリ → FitRoutine → アラームとリマインダー を許可
3. 同 → バッテリー を「制限なし」に
4. HUAWEI Health で FitRoutine の通知転送を ON（ウォッチに振動で届く）

## 初期データ

`src/db/seed.ts` に種目マスタと2026年8〜12月の実績が入っている。
初回起動時に投入され、各種目の「前回値」が最初から表示される。
