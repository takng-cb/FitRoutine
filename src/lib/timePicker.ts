import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { toTimeKey } from './date';

/**
 * Android 標準の時計ピッカーを開き、選ばれた時刻を "07:45" 形式で返す。
 * キャンセルされたら undefined。
 *
 * @param initial 初期表示する時刻。null なら現在時刻を5分単位に丸めて出す
 */
export function pickTime(initial: string | null): Promise<string | undefined> {
  const value = new Date();
  if (initial) {
    const [h, m] = initial.split(':').map(Number);
    value.setHours(h, m, 0, 0);
  } else {
    value.setMinutes(Math.ceil(value.getMinutes() / 5) * 5, 0, 0);
  }

  return new Promise((resolve) => {
    DateTimePickerAndroid.open({
      value,
      mode: 'time',
      is24Hour: true,
      onValueChange: (_event, date) => resolve(toTimeKey(date)),
      onDismiss: () => resolve(undefined),
      onError: () => resolve(undefined),
    });
  });
}
