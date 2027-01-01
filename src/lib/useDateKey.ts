import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { addDays, today } from './date';

/**
 * 今日から offset 日後の日付（"2027-01-01" 形式）。
 * 画面に戻ったとき、アプリが前面に戻ったとき、開いたまま0時を越えたときに更新する。
 *
 * 以前は画面を開いた時点の日付を固定で持っていたので、アプリを開いたまま日付をまたぐと
 * 「今日」が前の日のままになっていた。
 */
export function useDateKey(offset = 0): string {
  const compute = useCallback(() => addDays(today(), offset), [offset]);
  const [key, setKey] = useState(compute);
  // 同じ値なら React は描き直さない
  const refresh = useCallback(() => setKey(compute()), [compute]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    const timer = setTimeout(refresh, nextMidnight.getTime() - now.getTime());
    return () => {
      sub.remove();
      clearTimeout(timer);
    };
  }, [refresh, key]);

  return key;
}
