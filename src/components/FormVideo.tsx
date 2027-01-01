import { useVideoPlayer, VideoView } from 'expo-video';
import { StyleSheet } from 'react-native';
import { colors, radius } from '../constants/theme';

/**
 * フォーム動画を無音でループ再生する。
 * ジムで音楽を聴いていても止めないよう、他のアプリの音と混ぜる設定にしている。
 */
export function FormVideo({ source }: { source: number }) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers';
    p.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.video}
      nativeControls={false}
      contentFit="contain"
      accessibilityLabel="フォームの動画"
    />
  );
}

const styles = StyleSheet.create({
  video: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.cardAlt,
  },
});
