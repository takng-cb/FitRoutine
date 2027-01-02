import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { Suspense, useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DB_NAME, migrateDb } from '../src/db';
import { initNotifications } from '../src/lib/notifications';
import { useAppUpdates } from '../src/lib/useAppUpdates';
import { colors } from '../src/constants/theme';

function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

export default function RootLayout() {
  useAppUpdates();
  useEffect(() => {
    initNotifications().catch(() => {
      // 権限が取れなくてもアプリ自体は動かす
    });
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {/* DB の作成・初期データの投入が終わるまで、読み込み中の表示を出す */}
      <Suspense fallback={<Loading />}>
        <SQLiteProvider databaseName={DB_NAME} onInit={migrateDb} useSuspense>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.bg },
              headerTintColor: colors.text,
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="workout/[date]" options={{ title: '筋トレ記録' }} />
            <Stack.Screen name="workout/templates" options={{ title: 'トレーニングのテンプレート' }} />
            <Stack.Screen name="meal/[date]" options={{ title: '食事の記録' }} />
            <Stack.Screen name="meal/foods" options={{ title: 'よく食べるもの' }} />
            <Stack.Screen name="record/[id]" options={{ title: '記録' }} />
            <Stack.Screen name="settings" options={{ title: '設定' }} />
            <Stack.Screen name="day-templates" options={{ title: '曜日ごとの予定' }} />
            <Stack.Screen name="stretch/[id]" options={{ title: 'ストレッチ' }} />
            <Stack.Screen name="kegel/[id]" options={{ title: 'ケーゲル' }} />
          </Stack>
        </SQLiteProvider>
      </Suspense>
    </SafeAreaProvider>
  );
}
