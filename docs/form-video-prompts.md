# フォーム動画の生成プロンプト（Gemini 用・そのまま貼る版）

見た目は**マネキン風**（顔・髪なし、つや消しの明るい灰色、紺の短パンのみ着用）。2027-01-01 利用者の判断。

Guide `form`（筋トレのフォーム表示）に使う人物動画を、Gemini で作るための指示書。2027-01-01 作成。

このファイルの本文は `build_prompts.py` 相当のスクリプトで組み立てている。人物・場所・カメラ・守らせることの文は全種目で同じ。

## 使うAI

| | 動画 | 静止画 |
| --- | --- | --- |
| **Gemini** | **作れる**（Veo。1本8秒、1日の本数に上限あり） | 作れる |
| ChatGPT | **作れない**（Sora は2026年に終了） | 作れる |

→ **全部 Gemini でやる**（静止画も動画も）。

- 1日に作れる本数はプランで違い、目安は Plus 2本・Pro 3本・Ultra 5本（変わりやすい）。**失敗した生成も回数に数えられる**という報告がある
- 動画には音声も付くが、アプリでは無音で再生するので関係ない

## 手順

1. **基準の1枚**を作る（下の「0」）。全種目でこの人物を使う
2. 種目ごとに、基準の1枚を**添付して**「開始姿勢」のプロンプトを送る → 開始姿勢の静止画ができる（サイドレイズは不要）
3. その静止画を**添付して**「動画」のプロンプトを送る → 8秒の動画ができる
4. **目で見て大きく崩れていなければ採用**（厳密さは求めない。2027-01-01 利用者）。「確認」は見るときの目安。明らかにおかしいときだけ、ずれた点を英語で1文足して作り直す（例: `The arms must stop exactly at shoulder height.`）

確認の要点は一般的なフォームのもの。ジムのトレーナーなどの指導と違う点があれば、そちらを優先する。手とダンベルが自然か（指の数、ダンベルの大きさが変わらないか）は全種目で確認する。

## 0. 基準の1枚

```
Photorealistic full-body photo, front view, of a smooth, featureless mannequin with realistic athletic human proportions and subtle muscle definition. Matte light-gray surface, no face, no hair, no visible joints or seams. It wears only plain navy-blue athletic shorts with no logos. The hands have five fingers. Standing upright, feet hip-width apart, arms relaxed at the sides, holding one black dumbbell with a chrome handle in each hand, palms facing the body, elbows slightly bent. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal.
```

## 1. サイドレイズ（正面から）

**採用済み** → `assets/form/side-raise.mp4`（2027-01-01。元動画の 5.0〜8.2秒を切り出し）。テンポは指示より速め（上げ約0.5秒・下ろし約0.8秒）だが、厳密さは求めない方針なのでそのまま使う。

開始姿勢の静止画は不要（基準の1枚がそのまま開始姿勢）。**動画**は基準の1枚を添付して:

```
Animate the attached image. The mannequin performs two slow, controlled lateral raises. Each repetition: raise both arms out to the sides until the hands reach shoulder height (about 1 second), pause briefly, then lower slowly back to the sides (about 2 seconds). The elbows keep the same slight bend throughout. The arms never go above shoulder height. The shoulders stay down, with no shrugging. The torso stays completely still. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 肩の高さで止まっている（それより上げていない）
- 肘の曲がり具合が最後まで同じ
- 肩がすくんでいない。体が揺れていない

## 2. インクラインダンベルプレス（横から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. Change only the pose and camera angle: Side view from its left. It is lying on a black adjustable bench set to about 30 degrees incline, feet flat on the floor, back and hips on the bench. One dumbbell in each hand held just above the upper chest, palms facing forward, elbows pointing down and slightly out at about 45 to 60 degrees from the torso. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. The mannequin performs two slow, controlled incline dumbbell presses. Each repetition: press both dumbbells up until the arms are almost straight above the upper chest (about 1 second), then lower them slowly back to the upper chest (about 2 seconds). The back and hips stay on the bench. The wrists stay straight. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 背中と腰がベンチから浮いていない
- 下ろす位置が胸の上のほう
- 肘が真横（90度）まで開いていない
- 手首が反り返っていない

## 3. ダンベルプルオーバー（横から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. Change only the pose and camera angle: Side view from its left. It is lying on its back along a black flat bench, feet flat on the floor. It holds one single dumbbell with both hands, palms cupping the inner side of the top weight plate, arms extended above the chest with a slight bend in the elbows. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. The mannequin performs two slow, controlled dumbbell pullovers. Each repetition: keeping the same slight elbow bend, lower the single dumbbell in an arc back behind the head until the upper arms are roughly in line with the torso (about 2 seconds), then bring it back over the chest along the same arc (about 1 second). The hips stay on the bench and the lower back does not arch strongly. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- ダンベルは1個を両手で持っている
- 肘の角度がずっと同じ（曲げ伸ばしで上げていない）
- 腰が大きく反っていない

## 4. ダンベルフレンチプレス（横から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. Change only the pose and camera angle: Side view from its left. It is sitting upright on a black flat bench, feet flat on the floor, holding one single dumbbell with both hands directly overhead, arms fully extended, upper arms close to the head. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. The mannequin performs two slow, controlled overhead triceps extensions. Each repetition: bending only at the elbows, lower the single dumbbell behind the head (about 2 seconds), then extend the arms straight up again (about 1 second). The upper arms stay vertical and close to the head, the elbows do not flare out, and the torso stays upright. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 肘から先だけが動いている（上腕が前後に動いていない）
- 肘が外に大きく開いていない
- 背中が反っていない

## 5. ダンベルワンハンドロウ（横（右側から）から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. Change only the pose and camera angle: Side view from its right. Its left knee and left hand rest on a black flat bench, right foot on the floor. Its back is flat and roughly parallel to the floor. Its right arm hangs straight down holding one dumbbell, palm facing the bench. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. The mannequin performs two slow, controlled one-arm dumbbell rows with its right arm. Each repetition: pull the dumbbell up toward the right hip, the elbow moving back close to the body (about 1 second), pause briefly, then lower it slowly until the arm is straight (about 2 seconds). The back stays flat and the torso does not twist. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 背中が丸まっていない
- 体をひねって持ち上げていない
- 肩ではなく腰の方向へ引いている

## 6. ダンベルカール（斜め前から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. Change only the pose and camera angle: Front three-quarter view. It is standing tall, feet hip-width apart, one dumbbell in each hand, arms straight at the sides, palms facing forward. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. The mannequin performs two slow, controlled dumbbell biceps curls with both arms. Each repetition: curl the dumbbells up toward the shoulders by bending only at the elbows (about 1 second), then lower them slowly to full extension (about 2 seconds). The elbows stay pinned at the sides. No leaning back and no swinging. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 肘の位置が体の横から動いていない
- 体を後ろに反らして振り上げていない
- 下ろすときに腕を伸ばし切っている

## 7. ハンマーカール（斜め前から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. Change only the pose and camera angle: Front three-quarter view. It is standing tall, feet hip-width apart, one dumbbell in each hand, arms straight at the sides, palms facing each other (neutral grip). Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. The mannequin performs two slow, controlled hammer curls with both arms. Each repetition: keeping the palms facing each other the whole time, curl the dumbbells up toward the shoulders by bending only at the elbows (about 1 second), then lower them slowly to full extension (about 2 seconds). The elbows stay pinned at the sides. No leaning back and no swinging. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 手のひらが最後まで向かい合っている（途中でひねっていない）
- 肘の位置が動いていない
- 反動を使っていない

## 生成後の加工（アプリに入れる前に）

Gemini の動画は約10秒で、2回の上げ下げと前後の待ちが入り、音声トラックも付いている。アプリでは**1回分を無音でループ**させるので、こう加工する（ffmpeg）。

1. 動画を見て、腕を下ろして止まっている所から、次に止まる所までの1回分を選ぶ（例: サイドレイズは 5.0〜8.2秒）
2. 切り出し、最後の0.3秒を最初の0.3秒に重ねて溶かす（そのままだと体のわずかな揺れで、ループのたびに小さく飛ぶ）

```
ffmpeg -ss 5.0 -to 8.2 -i 元の動画.mp4 -an -vf "fps=24,format=yuv420p" -c:v libx264 -crf 12 seg.mp4
ffmpeg -i seg.mp4 -filter_complex "[0:v]split[a][b];[a]trim=0:0.3,setpts=PTS-STARTPTS[head];[b]trim=0.3,setpts=PTS-STARTPTS[body];[body][head]xfade=transition=fade:duration=0.3:offset=<切り出した長さ-0.6>,format=yuv420p[v]" -map "[v]" -an -c:v libx264 -crf 24 -preset slow -movflags +faststart 種目名.mp4
```

`offset` は「切り出した長さ − 0.6」（サイドレイズは 3.2秒なので 2.6）。できあがりは約3秒・200KB 前後。


- `assets/form/<種目>.mp4` に置く。ファイル名は英字（例: `side-raise.mp4`）
- `src/domain/formGuides.ts` に種目名（`exercises.name`）と動画・注意点を1行足すと、筋トレ記録のカードにフォーム欄が出る
- 再生は `expo-video`（PR #1 で追加済み）
- 上に重ねる表示（軌道・止める高さ・鍛える部位・テンポ）はアプリ側で描く。**動画ごとに人物の位置と大きさが違うと重ね表示が合わない**ので、画角がずれたものは作り直す
