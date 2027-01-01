# フォーム動画の生成プロンプト（Gemini / Veo 用）

Guide `form`（筋トレのフォーム表示）に使う人物動画を、生成AIで作るための指示書。
2027-01-01 作成。

## どのAIを使うか

| | 動画 | 静止画 |
| --- | --- | --- |
| **Gemini** | **作れる**（Veo。1本8秒、1日の本数に上限あり） | 作れる |
| ChatGPT | **作れない**（Sora は2026年に終了） | 作れる |

→ **動画は Gemini**。最初の1枚（人物を固定するための静止画）は、どちらで作ってもよい。

注意（2027-01 時点の調べ。変わりやすい）:

- Gemini アプリの動画は1本8秒。1日に作れる本数はプランで違い、目安は Plus 2本・Pro 3本・Ultra 5本。
  **失敗した生成も回数に数えられる**という報告がある。7種目を数回ずつ作ると、数日〜1週間かかる見込み
- Veo は音声も生成する。アプリでは無音で再生するので関係ない

## 進め方（3段階）

1. **人物を1人固定する**：下の「基準の1枚」で、全種目に使う人物の静止画を作る
2. **種目ごとの開始姿勢の静止画を作る**：基準の1枚を元に「同じ人物・同じ服・同じ背景で、姿勢だけ変える」
3. **動画にする**：開始姿勢の静止画を Gemini に渡し、種目の動きのプロンプトで8秒の動画にする

静止画を毎回渡すのは、**種目が変わっても同じ人物に見えるようにするため**。文章だけで頼むと、毎回違う人が出てくる。

うまくいかなかったときは、ずれた点を1文足して作り直す（例: `The arms must stop exactly at shoulder height.`）。

## 共通のブロック

プロンプトは英語のほうが指示どおりに動きやすい（一般論）。`{man/woman}` はどちらかに置き換える。

### 人物（CHARACTER）

```
A fit adult {man/woman} in their 30s with short dark hair, wearing a plain royal-blue tank top, dark gray athletic shorts and white sneakers. No logos or text on the clothing.
```

### 場所（SCENE）

```
Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned.
```

### カメラ（CAMERA）

```
Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal.
```

### 守らせること（RULES）

```
Anatomically correct body and hands. Each hand firmly grips the dumbbell handle with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

## 1. 基準の1枚（静止画・ChatGPT でも Gemini でも可）

```
Photorealistic full-body photo, front view, of [CHARACTER]. Standing upright, feet hip-width apart, arms relaxed at the sides, holding one dumbbell in each hand. [SCENE] [CAMERA]
```

`[CHARACTER]` などは上の共通ブロックの文をそのまま貼る。

## 2. 種目ごとの開始姿勢（静止画）

基準の1枚を添付して、こう頼む。`<開始姿勢>` には各種目の **Start** の文を入れる。

```
Keep exactly the same person, clothes, background and lighting as the attached image. Change only the pose and camera angle: <開始姿勢> Photorealistic, 16:9.
```

## 3. 動画にする（Gemini）

開始姿勢の静止画を添付して、こう頼む。

```
Animate the attached image. <動き> [CAMERA] [RULES]
```

---

## 種目ごと

まずはダンベル種目の7つ（軌道を自分で支えるので、フォームの見本の価値が大きい）。
マシン種目は軌道が決まっているので後回し。

各種目の「確認」は、生成された動画を採用するかの基準。**1つでも外れたら作り直す。**
要点は一般的なフォームのもの。ジムのトレーナーなどの指導と違う点があれば、そちらを優先する。

### サイドレイズ（正面から）

Start:
```
Front view. Standing tall, feet hip-width apart, one dumbbell in each hand hanging at the sides, palms facing the body, elbows slightly bent.
```

動き:
```
The person performs two slow, controlled lateral raises. Each repetition: raise both arms out to the sides until the hands reach shoulder height (about 1 second), pause briefly, then lower slowly back to the sides (about 2 seconds). The elbows keep the same slight bend throughout. The arms never go above shoulder height. The shoulders stay down, with no shrugging. The torso stays completely still.
```

確認:
- 肩の高さで止まっている（それより上げていない）
- 肘の曲がり具合が最後まで同じ
- 肩がすくんでいない。体が揺れていない
- 手とダンベルが自然（指の数、ダンベルの大きさが変わらない）

### インクラインダンベルプレス（横から）

Start:
```
Side view from the person's left. Lying on a black adjustable bench set to about 30 degrees incline, feet flat on the floor, back and hips on the bench. One dumbbell in each hand held just above the upper chest, palms facing forward, elbows pointing down and slightly out at about 45 to 60 degrees from the torso.
```

動き:
```
The person performs two slow, controlled incline dumbbell presses. Each repetition: press both dumbbells up until the arms are almost straight above the upper chest (about 1 second), then lower them slowly back to the upper chest (about 2 seconds). The back and hips stay on the bench. The wrists stay straight.
```

確認:
- 背中と腰がベンチから浮いていない
- 下ろす位置が胸の上のほう
- 肘が真横（90度）まで開いていない
- 手首が反り返っていない

### ダンベルプルオーバー（横から）

Start:
```
Side view from the person's left. Lying on the back along a black flat bench, feet flat on the floor. Holding one single dumbbell with both hands, palms cupping the inner side of the top weight plate, arms extended above the chest with a slight bend in the elbows.
```

動き:
```
The person performs two slow, controlled dumbbell pullovers. Each repetition: keeping the same slight elbow bend, lower the dumbbell in an arc back behind the head until the upper arms are roughly in line with the torso (about 2 seconds), then bring it back over the chest along the same arc (about 1 second). The hips stay on the bench and the lower back does not arch strongly.
```

確認:
- ダンベルは**1個を両手で**持っている
- 肘の角度が動きの間ずっと同じ（曲げ伸ばしで上げていない）
- 腰が大きく反っていない

### ダンベルフレンチプレス（横から）

Start:
```
Side view from the person's left. Sitting upright on a black flat bench, feet flat on the floor. Holding one single dumbbell with both hands directly overhead, arms fully extended, upper arms close to the head.
```

動き:
```
The person performs two slow, controlled overhead triceps extensions. Each repetition: bending only at the elbows, lower the dumbbell behind the head (about 2 seconds), then extend the arms straight up again (about 1 second). The upper arms stay vertical and close to the head, the elbows do not flare out, and the torso stays upright.
```

確認:
- 肘から先だけが動いている（上腕が前後に動いていない）
- 肘が外に大きく開いていない
- 背中が反っていない

### ダンベルワンハンドロウ（横から）

Start:
```
Side view from the person's right. Left knee and left hand resting on a black flat bench, right foot on the floor. Back flat and roughly parallel to the floor. The right arm hangs straight down holding one dumbbell, palm facing the bench.
```

動き:
```
The person performs two slow, controlled one-arm dumbbell rows with the right arm. Each repetition: pull the dumbbell up toward the right hip, the elbow moving back close to the body (about 1 second), pause briefly, then lower it slowly until the arm is straight (about 2 seconds). The back stays flat and the torso does not twist.
```

確認:
- 背中が丸まっていない
- 体をひねって持ち上げていない
- 肩ではなく腰の方向へ引いている

### ダンベルカール（斜め前から）

Start:
```
Front three-quarter view. Standing tall, feet hip-width apart, one dumbbell in each hand, arms straight at the sides, palms facing forward.
```

動き:
```
The person performs two slow, controlled dumbbell biceps curls with both arms. Each repetition: curl the dumbbells up toward the shoulders by bending only at the elbows (about 1 second), then lower them slowly to full extension (about 2 seconds). The elbows stay pinned at the sides. No leaning back and no swinging.
```

確認:
- 肘の位置が体の横から動いていない
- 体を後ろに反らして振り上げていない
- 下ろすときに腕を伸ばし切っている

### ハンマーカール（斜め前から）

Start:
```
Front three-quarter view. Standing tall, feet hip-width apart, one dumbbell in each hand, arms straight at the sides, palms facing each other (neutral grip).
```

動き:
```
The person performs two slow, controlled hammer curls with both arms. Each repetition: keeping the palms facing each other the whole time, curl the dumbbells up toward the shoulders by bending only at the elbows (about 1 second), then lower them slowly to full extension (about 2 seconds). The elbows stay pinned at the sides. No leaning back and no swinging.
```

確認:
- 手のひらが最後まで向かい合っている（途中でひねっていない）
- 肘の位置が動いていない
- 反動を使っていない

---

## できた動画の置き場所と使い方

- `assets/form/<種目>.mp4` に置く予定（未作成）。ファイル名は英字にする（例: `side-raise.mp4`）
- アプリでの再生には `expo-video` が要る（新しいネイティブ依存。入れるかは未決定）
- 上に重ねる表示（軌道・止める高さ・鍛える部位・テンポ）はアプリ側で描く。
  **動画ごとに人物の位置と大きさが違うと重ね表示が合わない**ので、画角を固定して作り、合わないものは作り直す
