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
src/lib/plans.ts         テンプレート→日次プラン生成、プリセット適用
src/lib/notifications.ts 通知のスケジュールと取り消し
src/constants/schedule.ts 曜日テンプレートと4プリセット（通常/出張/休息日/休日）
```

## 設計の決定事項

- **テンプレートと日次プランを分離**。曜日テンプレートから `daily_plans` を生成し、生成後は個別編集できる
- プリセットを当てるとその日の `plan_items` が丸ごと差し替わる
- 通知は「明日」画面で確定したときに一括スケジュール。項目を変えたら貼り直す
- 起床アラーム（7:30）はアプリではなくスマートウォッチの目覚まし機能を使う。アプリ通知では起こせない
- 食事は食品DBを持たず、`my_foods` にタップ登録する方式。利用者の食事が10品程度で固定されているため
- 重量の刻みは種目ごと（ジムのマシンは5kg刻み、ダンベルは1〜2.5kg）

## 未実装

1. 予定項目の**追加UI**（「明日」画面は削除とプリセット適用のみ）
2. 予定項目の時刻変更UI
3. 推移グラフ（Phase 2）
4. Claude API による週次レビュー生成（Phase 3）
5. Health Connect 連携（Phase 4）

優先度は 1 が最も高い。出張先でジムが使える日に1項目足す操作ができない。

## ビルド

開発中は **development ビルド**（開発クライアント）を使う。JS だけの変更は
ホットリロードで反映され、クラウドビルドを待ち直さずに済む。

```
npm install
npm install -g eas-cli
npx eas login
npx eas build -p android --profile development   # APK が出る
npx expo start --dev-client                      # 端末はこの dev サーバに繋ぐ
```

`build-apk.bat` が同じ内容をまとめてある（login とビルドまで）。

**APK を焼き直す必要があるのは、ネイティブ構成が変わったときだけ**。
`app.json` の plugins / permissions を触ったとき、新しい `expo-*` パッケージを
足したとき、SDK を上げたとき。画面やロジックの変更では不要。

`development` プロファイルは `developmentClient: true` なので、
`expo-dev-client` が依存に入っていることが前提（入っていないと、ビルドは通るが
`--dev-client` で接続できない APK が出る）。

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
