import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState } from 'react-native';

/**
 * アプリが前面に戻ったときに、新しい更新（EAS Update）を確かめる（2027-01-02）。
 * - 開発版（FR Dev）：あればすぐ受け取って開き直す。切り替えて戻るだけで直した画面が見られる
 * - 普段使い：受け取るだけ。反映は次にアプリを開いたとき（使っている途中で画面が変わらないように）
 * 開発サーバーから読み込んでいるとき（__DEV__）や、更新の仕組みが無いビルドでは何もしない
 */
export function useAppUpdates() {
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    const reloadNow = Constants.expoConfig?.extra?.variant === 'development';
    let busy = false;
    const check = async () => {
      if (busy) return;
      busy = true;
      try {
        const r = await Updates.checkForUpdateAsync();
        if (!r.isAvailable) return;
        await Updates.fetchUpdateAsync();
        if (reloadNow) await Updates.reloadAsync();
      } catch {
        // 電波が無いなどで失敗しても、今の版のまま使う
      } finally {
        busy = false;
      }
    };
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, []);
}
