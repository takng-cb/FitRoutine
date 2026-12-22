# FitRoutine

前日に翌日の行動を決め、通知に従って実行し、記録を1箇所に集約する個人用アプリ。
Expo (React Native) + SQLite。サーバーなし、データは端末内のみ。

要件定義: https://claude.ai/artifact/VJ7iqgnsaL6jTdyYqHxfJQ

## 画面

| 画面 | 役割 |
| --- | --- |
| 今日 | 本日の予定。タップで完了チェック。ジム項目から記録画面へ |
| 明日 | 翌日の予定を確認・編集し、プリセットを当てて確定。確定時に通知をセット |
| 記録 | 体重・体脂肪、食事（よく食べるものをタップで追加） |
| 筋トレ記録 | 種目ごとに前回値を初期表示し、±ボタンで重量・回数を調整して保存 |

## セットアップ

```bash
npm install
npx expo install --fix   # SDK 58 に合わせてバージョンを整える
```

`npx expo install --fix` は必須。パッケージは npm から直接入れたため、
Expo SDK との整合が取れていない可能性がある。

## 実機で動かす

`expo-notifications` の正確な時刻通知と `expo-sqlite` を使うため、
Expo Go ではなく development build か APK が必要。

### EAS Build（Android Studio 不要）

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview   # APK が生成されリンクが返る
```

`eas.json` の `preview` プロファイルに以下を入れておくと APK で出力される。

```json
{
  "build": {
    "preview": {
      "android": { "buildType": "apk" }
    }
  }
}
```

### ローカルビルド

```bash
npx expo prebuild -p android
npx expo run:android
```

## 端末側の設定

ビルドしたアプリで通知を機能させるには、インストール後に以下を確認する。

1. 通知の許可（初回起動時に要求）
2. 設定 > アプリ > FitRoutine > アラームとリマインダー を許可
3. 設定 > アプリ > FitRoutine > バッテリー を「制限なし」に
4. HUAWEI Health アプリで、FitRoutine の通知転送を ON（ウォッチに振動で届く）

起床アラーム（7:30）はウォッチの目覚まし機能を使う。アプリ通知では起こせない。

## データ

| テーブル | 内容 |
| --- | --- |
| `daily_plans` / `plan_items` | 日次プランとその項目 |
| `exercises` / `workout_logs` | 種目マスタと筋トレ記録 |
| `body_logs` | 体重・体脂肪率 |
| `meal_logs` / `my_foods` | 食事記録とよく食べるものの登録 |

曜日別テンプレートとプリセットは `src/constants/schedule.ts` にコードとして持つ。
変更したいときはここを直す。

初回起動時に種目マスタと直近の実績（2026年8月〜12月）が投入される。

## 未実装

- 推移グラフ（Phase 2）
- Claude API による週次レビュー自動生成（Phase 3）
- Health Connect 連携（Phase 4）
- 予定項目の時刻変更 UI（現在は削除と追加のみ）
