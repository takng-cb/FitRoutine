import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DB_NAME, migrateDb } from '../src/db';
import { initNotifications } from '../src/lib/notifications';
import { colors } from '../src/constants/theme';

function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

export default function RootLayout() {
  useEffect(() => {
    initNotifications().catch(() => {
      // 権限が取れなくてもアプリ自体は動かす
    });
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SQLiteProvider databaseName={DB_NAME} onInit={migrateDb} useSuspense={false}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="workout/[date]" options={{ title: '筋トレ記録' }} />
        </Stack>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}
