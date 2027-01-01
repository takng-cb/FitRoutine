/**
 * Guide `form`（筋トレのフォーム表示）の素材。キーは種目マスタの exercises.name（DB で一意）。
 *
 * 動画は Gemini（Veo）で作ったマネキンの動画を、1回分に切り出して無音にしたもの。
 * 作り方は docs/form-video-prompts.md。ここに無い種目はフォーム欄を出さない。
 */
export interface FormGuide {
  /** require() した動画。1回分でループ再生する */
  video: number;
  /** 動画の下に出す注意点（任意） */
  cues?: string[];
}

export const FORM_GUIDES: Record<string, FormGuide> = {
  サイドレイズ: {
    video: require('../../assets/form/side-raise.mp4'),
    cues: ['肩の高さまで上げる（それより上げない）', '肘は軽く曲げたまま', '肩をすくめない'],
  },
};

export function formGuideOf(exerciseName: string): FormGuide | undefined {
  return FORM_GUIDES[exerciseName];
}
