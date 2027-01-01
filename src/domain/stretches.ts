/**
 * ストレッチの流れ（Guide `timer`。2027-01-01 利用者の希望「ストレッチはタイマー機能と動画がほしい」）。
 * 種目は未定だったので、デスクワーク向けに首・胸・体側・股関節・お尻・もも裏を5分で回す案を入れた（利用者が直してよい）。
 * 左右があるものは別の段に分ける。動画ができたら video に require() を足す（筋トレと同じ作り方）
 */
export interface StretchStep {
  name: string;
  seconds: number;
  cue: string;
  video?: number;
}

export const STRETCH_ROUTINE: StretchStep[] = [
  { name: '首の横（右）', seconds: 30, cue: '右手で頭を右へ倒す。左肩は下げたまま' },
  { name: '首の横（左）', seconds: 30, cue: '左手で頭を左へ倒す。右肩は下げたまま' },
  { name: '胸を開く', seconds: 30, cue: '背中で手を組み、肩甲骨を寄せて胸を張る' },
  { name: '体側（右）', seconds: 30, cue: '右腕を上げ、体を左へ倒す。腰は動かさない' },
  { name: '体側（左）', seconds: 30, cue: '左腕を上げ、体を右へ倒す。腰は動かさない' },
  { name: '股関節の前（右）', seconds: 30, cue: '右膝を床につけて前後に開き、腰を前へ押し出す' },
  { name: '股関節の前（左）', seconds: 30, cue: '左膝を床につけて前後に開き、腰を前へ押し出す' },
  { name: 'お尻（右）', seconds: 30, cue: '座って右足首を左膝にのせ、背すじを伸ばして前へ倒れる' },
  { name: 'お尻（左）', seconds: 30, cue: '座って左足首を右膝にのせ、背すじを伸ばして前へ倒れる' },
  { name: 'もも裏', seconds: 30, cue: '脚を伸ばして座り、背すじを伸ばしたまま前へ倒れる' },
];

export const routineSeconds = (steps: StretchStep[]) => steps.reduce((a, s) => a + s.seconds, 0);
