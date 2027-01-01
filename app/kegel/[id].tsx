import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { colors, font, radius, spacing } from '../../src/constants/theme';
import { KEGEL } from '../../src/domain/kegel';
import { numberIn, saveLog } from '../../src/lib/activityLogs';
import { setItemDone } from '../../src/lib/planEdits';

type Phase = 'squeeze' | 'release' | 'rest';
const SIZE = 240;

/**
 * ケーゲルのテンポ誘導（Guide `tempo`）。動きが外から見えないので、円の伸び縮みと振動で合図する。
 * 締める＝円が大きくなる・短く1回振動、緩める＝小さくなる・短く2回振動。10回で1セット、セットの間は休み。
 * 最後まで進むか「ここで終える」で、終えたセット数を記録して完了にする
 */
export default function KegelScreen() {
  useKeepAwake();
  const db = useSQLiteContext();
  const router = useRouter();
  const navigation = useNavigation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const itemId = Number(id);

  const [sets, setSets] = useState(3);
  const [info, setInfo] = useState<{ date: string; kind: string } | null>(null);
  const [set, setSet] = useState(1);
  const [rep, setRep] = useState(1);
  const [phase, setPhase] = useState<Phase>('squeeze');
  const [left, setLeft] = useState(KEGEL.squeezeSec * 1000);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [doneSets, setDoneSets] = useState<number | null>(null);
  const completed = useRef(0);
  const last = useRef(0);

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'ケーゲル' });
  }, [navigation]);

  useEffect(() => {
    db.getFirstAsync<{ date: string; kind: string; label: string }>(
      'SELECT date, kind, label FROM plan_items WHERE id = ?',
      [itemId]
    ).then((r) => {
      if (!r) return;
      setInfo({ date: r.date, kind: r.kind });
      setSets(numberIn(r.label, 'セット') ?? 3);
    });
  }, [db, itemId]);

  const finish = async () => {
    setRunning(false);
    const n = completed.current;
    if (info && n > 0) {
      await saveLog(db, { date: info.date, planItemId: itemId, kind: info.kind, count: n });
      await setItemDone(db, info.date, itemId, true);
    }
    setDoneSets(n);
  };

  useEffect(() => {
    if (!running) return;
    last.current = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      const dt = now - last.current;
      last.current = now;
      setLeft((p) => p - dt);
    }, 100);
    return () => clearInterval(t);
  }, [running]);

  // 段の切り替え（締める → 緩める → 次の回 … 10回でセット終わり → 休み → 次のセット）
  useEffect(() => {
    if (!running || left > 0) return;
    if (phase === 'squeeze') {
      setPhase('release');
      setLeft(KEGEL.releaseSec * 1000);
      Vibration.vibrate([0, 60, 80, 60]);
    } else if (phase === 'release') {
      if (rep < KEGEL.repsPerSet) {
        setRep(rep + 1);
        setPhase('squeeze');
        setLeft(KEGEL.squeezeSec * 1000);
        Vibration.vibrate(80);
      } else {
        completed.current = set;
        if (set >= sets) {
          Vibration.vibrate(400);
          finish();
        } else {
          setPhase('rest');
          setLeft(KEGEL.restSec * 1000);
          Vibration.vibrate(300);
        }
      }
    } else {
      setSet(set + 1);
      setRep(1);
      setPhase('squeeze');
      setLeft(KEGEL.squeezeSec * 1000);
      Vibration.vibrate(80);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, running]);

  if (doneSets != null) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.doneTitle}>おつかれさま</Text>
        <Text style={styles.doneSub}>
          {doneSets > 0
            ? `${doneSets}セットを記録して、ケーゲルを完了にしました`
            : '1セット終える前に止めたので、記録はしていません'}
        </Text>
        <Pressable onPress={() => router.back()} style={styles.primary} accessibilityRole="button">
          <Text style={styles.primaryText}>戻る</Text>
        </Pressable>
      </View>
    );
  }

  const phaseSec = phase === 'squeeze' ? KEGEL.squeezeSec : phase === 'release' ? KEGEL.releaseSec : KEGEL.restSec;
  const frac = 1 - Math.max(0, left) / (phaseSec * 1000);
  const scale = phase === 'squeeze' ? 0.55 + 0.45 * frac : phase === 'release' ? 1 - 0.45 * frac : 0.55;
  const label = phase === 'squeeze' ? '締める' : phase === 'release' ? '緩める' : '休む';
  const color = phase === 'squeeze' ? colors.accent : phase === 'release' ? colors.done : colors.muted;

  return (
    <View style={styles.screen}>
      <Text style={styles.count}>
        {set} / {sets} セット　・　{phase === 'rest' ? '次のセットまで' : `${rep} / ${KEGEL.repsPerSet} 回`}
      </Text>
      <View style={styles.center}>
        <View style={styles.stage}>
          <View
            style={[
              styles.circle,
              { backgroundColor: color, opacity: 0.85, transform: [{ scale: started ? scale : 0.55 }] },
            ]}
          />
          <View style={styles.labelWrap} accessibilityLiveRegion="polite">
            <Text style={styles.phase}>{started ? label : '準備'}</Text>
            <Text style={styles.secs}>{started ? Math.ceil(Math.max(0, left) / 1000) : ''}</Text>
          </View>
        </View>
        <Text style={styles.note}>
          締める {KEGEL.squeezeSec}秒・緩める {KEGEL.releaseSec}秒・{KEGEL.repsPerSet}回で1セット
        </Text>
      </View>

      {!started ? (
        <Pressable
          onPress={() => {
            setStarted(true);
            setRunning(true);
            Vibration.vibrate(80);
          }}
          style={styles.primary}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>はじめる（{sets}セット）</Text>
        </Pressable>
      ) : (
        <>
          <Pressable onPress={() => setRunning(!running)} style={styles.primary} accessibilityRole="button">
            <Text style={styles.primaryText}>{running ? '一時停止' : '再開'}</Text>
          </Pressable>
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
        <Text style={styles.link}>テンポを使わずにセット数だけ記録する</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  count: { color: colors.textDim, fontSize: font.small, textAlign: 'center', fontVariant: ['tabular-nums'] },
  stage: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2 },
  labelWrap: { alignItems: 'center' },
  phase: { color: '#fff', fontSize: 30, fontWeight: '700' },
  secs: { color: '#fff', fontSize: 22, fontWeight: '600', marginTop: 2, fontVariant: ['tabular-nums'] },
  note: { color: colors.textDim, fontSize: font.tiny, marginTop: spacing.xl },
  primary: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  finish: { height: 48, alignItems: 'center', justifyContent: 'center' },
  finishText: { color: colors.textDim, fontSize: font.small, textDecorationLine: 'underline' },
  link: {
    color: colors.muted,
    fontSize: font.tiny,
    textAlign: 'center',
    textDecorationLine: 'underline',
    marginTop: spacing.xs,
  },
  doneTitle: { color: colors.text, fontSize: 28, fontWeight: '700' },
  doneSub: { color: colors.textDim, fontSize: font.body, marginTop: spacing.sm, textAlign: 'center' },
});
