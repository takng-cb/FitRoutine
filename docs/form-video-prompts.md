# フォーム動画の生成プロンプト（Gemini 用・そのまま貼る版）

見た目は**マネキン風**（顔・髪なし、つや消しの明るい灰色、紺の短パンのみ着用）。2027-01-01 利用者の判断。

Guide `form`（筋トレのフォーム表示）に使う人物動画を、Gemini で作るための指示書。2027-01-01 作成。
ダンベル7種目（1〜7）と、マシン13種目（8〜20。2027-01-01 追加）。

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

1. **基準の1枚**を作る（下の「0」）。全種目でこの人物を使う。
   別のアカウントで作るときは作り直さず、採用済みのサイドレイズ動画の最初のコマ（`assets/form/side-raise.mp4` の0秒）を基準の1枚として添付する
   （2027-01-02：添付せずに作ったら肌の色が変わった。以後、開始姿勢と動画のプロンプトにも色と服装を文で書いてある）
2. 種目ごとに、基準の1枚を**添付して**「開始姿勢」のプロンプトを送る → 開始姿勢の静止画ができる（サイドレイズは不要）
3. その静止画を**添付して**「動画」のプロンプトを送る → 8秒の動画ができる
4. **目で見て大きく崩れていなければ採用**（厳密さは求めない。2027-01-01 利用者）。「確認」は見るときの目安。明らかにおかしいときだけ、ずれた点を英語で1文足して作り直す（例: `The arms must stop exactly at shoulder height.`）

確認の要点は一般的なフォームのもの。ジムのトレーナーなどの指導と違う点があれば、そちらを優先する。手とダンベルが自然か（指の数、ダンベルの大きさが変わらないか）は全種目で確認する。

確認（全種目共通）:
- マネキンの色がつや消しの明るい灰色のまま（肌色になっていない）。短パンは紺
- 1個を両手で持つ種目（3・4）と片手の種目（5）は、ダンベルが1個だけ（基準の1枚は2個持っているので、増えやすい）

## 0. 基準の1枚

```
Photorealistic full-body photo, front view, of a smooth, featureless mannequin with realistic athletic human proportions and subtle muscle definition. Matte light-gray surface, no face, no hair, no visible joints or seams. It wears only plain navy-blue athletic shorts with no logos. The hands have five fingers. Standing upright, feet hip-width apart, arms relaxed at the sides, holding one black dumbbell with a chrome handle in each hand, palms facing the body, elbows slightly bent. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal.
```

## 1. サイドレイズ（正面から）

**採用済み** → `assets/form/side-raise.mp4`（2027-01-01。元動画の 5.0〜8.2秒を切り出し）。テンポは指示より速め（上げ約0.5秒・下ろし約0.8秒）だが、厳密さは求めない方針なのでそのまま使う。

開始姿勢の静止画は不要（基準の1枚がそのまま開始姿勢）。**動画**は基準の1枚を添付して:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled lateral raises. Each repetition: raise both arms out to the sides until the hands reach shoulder height (about 1 second), pause briefly, then lower slowly back to the sides (about 2 seconds). The elbows keep the same slight bend throughout. The arms never go above shoulder height. The shoulders stay down, with no shrugging. The torso stays completely still. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 肩の高さで止まっている（それより上げていない）
- 肘の曲がり具合が最後まで同じ
- 肩がすくんでいない。体が揺れていない

## 2. インクラインダンベルプレス（横から）

**採用済み** → `assets/form/incline-dumbbell-press.mp4`（2027-01-01。元動画の 3.46〜7.42秒の1回分、0.3秒のクロスフェードでつないだ）。

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose and camera angle: Side view from its left. It is lying on a black adjustable bench set to about 30 degrees incline, feet flat on the floor, back and hips on the bench. One dumbbell in each hand held just above the upper chest, palms facing forward, elbows pointing down and slightly out at about 45 to 60 degrees from the torso. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled incline dumbbell presses. Each repetition: press both dumbbells up until the arms are almost straight above the upper chest (about 1 second), then lower them slowly back to the upper chest (about 2 seconds). The back and hips stay on the bench. The wrists stay straight. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 背中と腰がベンチから浮いていない
- 下ろす位置が胸の上のほう
- 肘が真横（90度）まで開いていない
- 手首が反り返っていない

## 3. ダンベルプルオーバー（横から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change the pose, the camera angle and the equipment: Side view from its left. It is lying on its back along a black flat bench, feet flat on the floor. There is only ONE dumbbell in the whole scene: remove the second dumbbell from the attached image completely. It holds this one dumbbell with both hands together, palms cupping the inner side of the top weight plate, arms extended above the chest with a slight bend in the elbows. Both hands are on the same single dumbbell; no dumbbell in each hand, no dumbbell on the floor or bench. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the bench and the one dumbbell. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled dumbbell pullovers. Each repetition: keeping the same slight elbow bend, lower the single dumbbell in an arc back behind the head until the upper arms are roughly in line with the torso (about 2 seconds), then bring it back over the chest along the same arc (about 1 second). The hips stay on the bench and the lower back does not arch strongly. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- ダンベルは1個を両手で持っている
- 肘の角度がずっと同じ（曲げ伸ばしで上げていない）
- 腰が大きく反っていない

## 4. ダンベルフレンチプレス（横から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change the pose, the camera angle and the equipment: Side view from its left. It is sitting upright on a black flat bench, feet flat on the floor. There is only ONE dumbbell in the whole scene: remove the second dumbbell from the attached image completely. It holds this one dumbbell vertically with both hands together directly overhead, both palms cupping the underside of the top weight plate, arms fully extended, upper arms close to the head. Both hands are on the same single dumbbell; no dumbbell in each hand, no dumbbell on the floor or bench. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the bench and the one dumbbell. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled overhead triceps extensions. Each repetition: bending only at the elbows, lower the single dumbbell behind the head (about 2 seconds), then extend the arms straight up again (about 1 second). The upper arms stay vertical and close to the head, the elbows do not flare out, and the torso stays upright. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 肘から先だけが動いている（上腕が前後に動いていない）
- 肘が外に大きく開いていない
- 背中が反っていない

## 5. ダンベルワンハンドロウ（横（右側から）から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose and camera angle: Side view from its right. Its left knee and left hand rest on a black flat bench, right foot on the floor. Its back is flat and roughly parallel to the floor. Its right arm hangs straight down holding one dumbbell, palm facing the bench. There is only ONE dumbbell in the whole scene: remove the second dumbbell from the attached image; the left hand is empty and rests flat on the bench. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled one-arm dumbbell rows with its right arm. Each repetition: pull the dumbbell up toward the right hip, the elbow moving back close to the body (about 1 second), pause briefly, then lower it slowly until the arm is straight (about 2 seconds). The back stays flat and the torso does not twist. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 背中が丸まっていない
- 体をひねって持ち上げていない
- 肩ではなく腰の方向へ引いている

## 6. ダンベルカール（斜め前から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose and camera angle: Front three-quarter view. It is standing tall, feet hip-width apart, one dumbbell in each hand, arms straight at the sides, palms facing forward. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled dumbbell biceps curls with both arms. Each repetition: curl the dumbbells up toward the shoulders by bending only at the elbows (about 1 second), then lower them slowly to full extension (about 2 seconds). The elbows stay pinned at the sides. No leaning back and no swinging. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 肘の位置が体の横から動いていない
- 体を後ろに反らして振り上げていない
- 下ろすときに腕を伸ばし切っている

## 7. ハンマーカール（斜め前から）

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose and camera angle: Front three-quarter view. It is standing tall, feet hip-width apart, one dumbbell in each hand, arms straight at the sides, palms facing each other (neutral grip). Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled hammer curls with both arms. Each repetition: keeping the palms facing each other the whole time, curl the dumbbells up toward the shoulders by bending only at the elbows (about 1 second), then lower them slowly to full extension (about 2 seconds). The elbows stay pinned at the sides. No leaning back and no swinging. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. Each hand firmly grips the dumbbell with five fingers. The dumbbells never change size, merge with the hands, or float. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 手のひらが最後まで向かい合っている（途中でひねっていない）
- 肘の位置が動いていない
- 反動を使っていない

## マシン（13種目）

2027-01-01 利用者の判断で、マシンにも動画を付ける（「どれかわからなくなる」ため）。人物・場所・カメラの文はダンベルと同じで、
守らせることだけマシン用（マシンの形が変わらない、手がハンドルから離れない）。マシンは実在の製品に似せず、ロゴも文字も無い黒い汎用の機械にしている。

- リアデルト（Pull）は、リアデルト（Push）と同じマシンなので、同じ動画を使う
- ファイル名は `assets/form/<英名>.mp4`（下の各見出しの横）。加工の手順はダンベルと同じ（下の「生成後の加工」）
- 出来上がった動画の動きが、実際に通うジムのマシンと違っていても、どの種目か見分けられれば採用でよい

## 8. チェストプレス（横から）　`chest_press.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Side view from its left. It sits upright on a seated chest press machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), back against the backrest, feet flat on the floor, gripping the two horizontal handles at mid-chest height with elbows bent and slightly below the shoulders. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled seated chest presses. Each repetition: push both handles forward until the arms are almost straight (about 1 second), then return slowly until the hands are beside the chest again (about 2 seconds). The back stays against the backrest and the shoulders stay down. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 背中が背もたれから離れていない
- 押し切っても肘を伸ばしきっていない
- 肩がすくんでいない

## 9. ショルダープレス（横から）　`shoulder_press.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Side view from its left. It sits upright on a seated shoulder press machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), back against the backrest, feet flat on the floor, gripping the two handles at shoulder height with elbows bent below the hands. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled seated shoulder presses. Each repetition: press both handles straight up until the arms are almost straight overhead (about 1 second), then lower them slowly back to shoulder height (about 2 seconds). The lower back does not arch away from the backrest. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 背中が背もたれについたまま
- 腰が反っていない
- 真上へ押している

## 10. ペックフライ（正面から）　`pec_fly.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Front view. It sits upright on a pec fly machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), back against the backrest, arms open wide to the sides at shoulder height, elbows slightly bent, hands on the two vertical handles. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled pec flyes. Each repetition: bring both arms together in a wide arc until the hands meet in front of the chest (about 1 second), then open them slowly back out to the sides (about 2 seconds). The elbow bend stays the same throughout. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 肘の曲がり具合が同じ
- 胸の前で腕を閉じている
- 開くときに肩より後ろまで引いていない

## 11. リアデルト（斜め後ろから）　`rear_delt.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Rear three-quarter view. It sits facing a rear delt fly machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), chest against the front pad, arms extended forward at shoulder height holding the two handles. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled reverse flyes. Each repetition: open both arms out to the sides in a wide arc until they are in line with the shoulders (about 1 second), then bring them slowly back to the front (about 2 seconds). The chest stays on the pad and the shoulders do not shrug. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 胸がパッドから離れていない
- 肩がすくんでいない
- 腕を横へ大きく開いている

## 12. ラットプルダウン（斜め前から）　`lat_pulldown.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Front three-quarter view. It sits at a lat pulldown machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text) with its thighs under the knee pads, reaching up to hold a long straight bar with a wide overhand grip, arms extended overhead. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled lat pulldowns. Each repetition: pull the bar down to the upper chest, driving the elbows down and back and lifting the chest slightly (about 1 second), then let the bar rise slowly until the arms are extended again (about 2 seconds). No leaning far back and no jerking. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- バーを鎖骨のあたりまで引いている
- 上体を大きく後ろに倒していない
- 反動を使っていない

## 13. プーリーロー（横から）　`seated_row.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Side view from its left. It sits on a seated cable row machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), feet on the foot plate, knees slightly bent, torso upright, arms extended forward holding a close-grip V handle attached to the cable. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled seated cable rows. Each repetition: pull the handle to the stomach, squeezing the shoulder blades together (about 1 second), then extend the arms slowly forward again (about 2 seconds). The torso stays upright and does not rock back and forth. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 上体が前後に揺れていない
- お腹へ引いている
- 肩甲骨を寄せている

## 14. ナローラットプルダウン（斜め前から）　`narrow_pulldown.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Front three-quarter view. It sits at a lat pulldown machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text) with its thighs under the knee pads, holding a close-grip V handle attached to the cable overhead, arms extended, palms facing each other. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled close-grip pulldowns. Each repetition: pull the handle down to the lower chest, the elbows traveling down close to the sides of the body (about 1 second), then let it rise slowly until the arms are extended (about 2 seconds). No leaning back and no jerking. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 肘が体の横を通っている
- 胸の下のほうへ引いている
- 反動を使っていない

## 15. レッグプレス（横から）　`leg_press.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Side view from its left. It sits in a seated leg press machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), back and hips against the seat, feet flat on the foot plate at hip width, knees bent about 90 degrees, hands on the side handles. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled leg presses. Each repetition: push the foot plate away until the legs are almost straight without locking the knees (about 1 second), then bend the knees slowly back to about 90 degrees (about 2 seconds). The hips and lower back stay on the seat. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 腰とお尻がシートから浮いていない
- 膝を伸ばしきっていない
- 膝とつま先の向きがそろっている

## 16. レッグカール（横から）　`leg_curl.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Side view from its left. It sits on a seated leg curl machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), back against the backrest, the thigh pad over the knees, the lower pad behind the ankles, legs extended forward, hands on the side handles. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled seated leg curls. Each repetition: bend the knees to pull the lower pad down and back under the seat (about 1 second), then let the legs extend slowly forward again (about 2 seconds). The back stays against the backrest. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 背中が背もたれについたまま
- かかとをお尻の方へ引いている
- 戻すときにゆっくり

## 17. レッグエクステンション（横から）　`leg_extension.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Side view from its left. It sits on a leg extension machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), back against the backrest, knees bent about 90 degrees, the pad resting on the front of the lower shins, hands on the side handles. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled leg extensions. Each repetition: straighten the knees to lift the pad until the legs are straight (about 1 second), hold briefly, then lower slowly back to about 90 degrees (about 2 seconds). The hips stay on the seat. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 膝を伸ばしきった所で一瞬止めている
- お尻がシートから浮いていない
- ゆっくり下ろしている

## 18. アダクター（正面から）　`adductor.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Front view. It sits upright on a hip adductor machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), back against the backrest, legs spread wide apart with the inner knees against the two pads, hands on the side handles. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled hip adductions. Each repetition: squeeze the legs together until the pads nearly meet (about 1 second), then let the legs open slowly back out (about 2 seconds). The back stays against the backrest. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 脚を内側へ閉じている
- 背中が背もたれについたまま
- 開くときに反動を使っていない

## 19. アブダクション（正面から）　`abductor.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Front view. It sits upright on a hip abductor machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), back against the backrest, knees together with the outer knees against the two pads, hands on the side handles. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled hip abductions. Each repetition: push the legs apart as far as comfortable (about 1 second), then bring them slowly back together (about 2 seconds). The back stays against the backrest. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- 脚を外側へ開いている
- 背中が背もたれについたまま
- 閉じるときにゆっくり

## 20. アブドミナル（横から）　`ab_crunch.mp4`

**開始姿勢**（基準の1枚を添付して）:

```
Keep exactly the same mannequin, clothes, background and lighting as the attached image, but it no longer holds dumbbells. The mannequin is smooth and featureless with a matte light-gray surface (the same light gray as the attached image, not skin-colored, not white, not dark), no face, no hair, wearing only plain navy-blue athletic shorts. Change only the pose, the camera angle and the equipment: Side view from its left. It sits on a seated abdominal crunch machine (a generic, unbranded gym machine in matte black steel with dark gray padding and a plain weight stack, with no logos, no labels and no text), feet hooked under the lower pads, upper body upright against the chest pad, hands holding the handles beside the shoulders. Plain, seamless dark charcoal studio background and floor. Soft, even studio lighting. Nothing else in the scene except the equipment mentioned. The whole body is fully in frame with some space around it. 16:9 horizontal. Photorealistic.
```

**動画**（いま作った開始姿勢の静止画を添付して）:

```
Animate the attached image. Keep the mannequin's matte light-gray surface, featureless head and navy-blue shorts exactly as in the image for the whole video; its color and appearance never change. The mannequin performs two slow, controlled seated crunches. Each repetition: curl the upper body forward and down by contracting the abdomen, rounding the spine (about 1 second), then return slowly to upright (about 2 seconds). The arms do not pull; the movement comes from the abdomen. Static, locked-off camera. No camera movement, no zoom, no cuts. The whole body stays fully in frame with some space around it at all times. 16:9 horizontal. Correct human proportions. The hands have five fingers and stay on the machine's handles or pads. The machine keeps exactly the same shape, size and position the whole time; only its moving arm or cable moves with the mannequin, and the weight stack rises and falls with each repetition. Smooth, controlled, realistic gym movement with no swinging or momentum. The mannequin moves naturally like a trained athlete, not stiff or robotic. The video starts and ends in exactly the same starting position so it can loop seamlessly. No music, no speech, no on-screen text.
```

確認:
- お腹を縮めて背中を丸めている
- 腕で引いていない
- ゆっくり戻している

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
