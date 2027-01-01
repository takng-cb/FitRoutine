import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, font, radius, spacing } from '../../src/constants/theme';
import { STRETCH_ROUTINE, routineSeconds } from '../../src/domain/stretches';
import { saveLog } from '../../src/lib/activityLogs';
import { setItemDone } from '../../src/lib/planEdits';

const RING = 220;
const STROKE = 12;
const R = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

/**
 * ストレッチのタイマー（Guide `timer`）。今日の予定の「ストレッチ」を押すと開く。
 * 種目ごとの秒数で自動で進み、切り替えで振動する。画面は消えないようにする。
 * 最後まで進むか「ここで終える」で、やった時間を記録してその項目を完了にする
 */
export default function StretchScreen() {
  useKeepAwake();
  const db = useSQLiteContext();
  const router = useRouter();
  const navigation = useNavigation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const itemId = Number(id);
  const steps = STRETCH_ROUTINE;

  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState(steps[0].seconds * 1000);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [doneMinutes, setDoneMinutes] = useState<number | null>(null);
  const activeMs = useRef(0);
  const last = useRef(0);

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'ストレッチ' });
  }, [navigation]);

  const finish = async () => {
    setRunning(false);
    const minutes = Math.max(1, Math.round(activeMs.current / 60000));
    const row = await db.getFirstAsync<{ date: string; kind: string }>(
      'SELECT date, kind FROM plan_items WHERE id = ?',
      [itemId]
    );
    if (row) {
      await saveLog(db, { date: row.date, planItemId: itemId, kind: row.kind, minutes });
      await setItemDone(db, row.date, itemId, true);
    }
    setDoneMinutes(minutes);
  };

  useEffect(() => {
    if (!running) return;
    last.current = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      const dt = now - last.current;
      last.current = now;
      activeMs.current += dt;
      setLeft((prev) => prev - dt);
    }, 200);
    return () => clearInterval(t);
  }, [running]);

  // 残りが0になったら次の種目へ。最後なら終える
  useEffect(() => {
    if (!running || left > 0) return;
    Vibration.vibrate(400);
    if (index + 1 >= steps.length) {
      finish();
    } else {
      setIndex(index + 1);
      setLeft(steps[index + 1].seconds * 1000);
    }
    // finish は毎回作り直されるが、ここで呼ぶのは最後の1回だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, running]);

  const go = (to: number) => {
    const i = Math.min(Math.max(to, 0), steps.length - 1);
    setIndex(i);
    setLeft(steps[i].seconds * 1000);
  };

  const start = () => {
    setStarted(true);
    setRunning(true);
    Vibration.vibrate(150);
  };

  if (doneMinutes != null) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.doneTitle}>おつかれさま</Text>
        <Text style={styles.doneSub}>{doneMinutes}分を記録して、ストレッチを完了にしました</Text>
        <Pressable onPress={() => router.back()} style={styles.primary} accessibilityRole="button">
          <Text style={styles.primaryText}>戻る</Text>
        </Pressable>
      </View>
    );
  }

  const step = steps[index];
  const next = steps[index + 1];
  const frac = Math.max(0, left) / (step.seconds * 1000);
  const secs = Math.ceil(Math.max(0, left) / 1000);
  const total = routineSeconds(steps);
  const doneSecs = steps.slice(0, index).reduce((a, s) => a + s.seconds, 0) + (step.seconds - Math.max(0, left) / 1000);

  return (
    <View style={styles.screen}>
      <View style={styles.progressRow}>
        <View style={styles.progress}>
          <View style={[styles.progressFill, { width: `${(doneSecs / total) * 100}%` }]} />
        </View>
        <Text style={styles.progressText}>
          {index + 1} / {steps.length}
        </Text>
      </View>

      <View style={styles.center}>
        <Text style={styles.name}>{step.name}</Text>
        <Text style={styles.cue}>{step.cue}</Text>

        <View style={styles.ringWrap} accessibilityLabel={`残り${secs}秒`}>
          <Svg width={RING} height={RING}>
            <Circle cx={RING / 2} cy={RING / 2} r={R} stroke={colors.border} strokeWidth={STROKE} fill="none" />
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={R}
              stroke={colors.accent}
              strokeWidth={STROKE}
              fill="none"
              strokeDasharray={`${CIRC} ${CIRC}`}
              strokeDashoffset={CIRC * (1 - frac)}
              strokeLinecap="round"
              transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
            />
          </Svg>
          <Text style={styles.secs}>{secs}</Text>
        </View>

        <Text style={styles.next}>{next ? `次：${next.name}` : '最後の種目'}</Text>
      </View>

      <View style={styles.controls}>
        {!started ? (
          <Pressable onPress={start} style={styles.primary} accessibilityRole="button">
            <Text style={styles.primaryText}>はじめる（{Math.round(total / 60)}分）</Text>
          </Pressable>
        ) : (
          <>
            <View style={styles.row}>
              <Pressable onPress={() => go(index - 1)} style={styles.sub} accessibilityRole="button" accessibilityLabel="前の種目">
                <Text style={styles.subText}>‹ 前へ</Text>
              </Pressable>
              <Pressable
                onPress={() => setRunning(!running)}
                style={[styles.sub, styles.pause]}
                accessibilityRole="button"
              >
                <Text style={[styles.subText, { color: '#fff' }]}>{running ? '一時停止' : '再開'}</Text>
              </Pressable>
              <Pressable onPress={() => go(index + 1)} style={styles.sub} accessibilityRole="button" accessibilityLabel="次の種目">
                <Text style={styles.subText}>次へ ›</Text>
              </Pressable>
            </View>
            <Pressable onPress={finish} style={styles.finish} accessibilityRole="button">
              <Text style={styles.finishText}>ここで終えて記録する</Text>
            </Pressable>
          </>
        )}
        <Pressable
          onPress={() => router.replace({ pathname: '/record/[id]', params: { id: String(itemId) } })}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text style={styles.link}>タイマーを使わずに時間だけ記録する</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  progress: { flex: 1, height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.accent },
  progressText: { color: colors.textDim, fontSize: font.tiny, fontVariant: ['tabular-nums'] },
  name: { color: colors.text, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  cue: { color: colors.textDim, fontSize: font.body, textAlign: 'center', marginTop: spacing.sm, lineHeight: 22, maxWidth: 320 },
  ringWrap: { marginVertical: spacing.xl, alignItems: 'center', justifyContent: 'center' },
  secs: { position: 'absolute', color: colors.text, fontSize: 64, fontWeight: '700', fontVariant: ['tabular-nums'] },
  next: { color: colors.textDim, fontSize: font.small },
  controls: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  sub: {
    flex: 1,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pause: { backgroundColor: colors.accent, flex: 1.3 },
  subText: { color: colors.text, fontSize: 15, fontWeight: '700' },
  primary: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    marginTop: spacing.lg,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  finish: { height: 48, alignItems: 'center', justifyContent: 'center' },
  finishText: { color: colors.textDim, fontSize: font.small, textDecorationLine: 'underline' },
  link: { color: colors.muted, fontSize: font.tiny, textAlign: 'center', textDecorationLine: 'underline', marginTop: spacing.xs },
  doneTitle: { color: colors.text, fontSize: 28, fontWeight: '700' },
  doneSub: { color: colors.textDim, fontSize: font.body, marginTop: spacing.sm, textAlign: 'center' },
});
