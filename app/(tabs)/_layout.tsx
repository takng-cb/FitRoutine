import { Tabs } from 'expo-router';
import { CalendarIcon, LogsIcon, TodayIcon, TomorrowIcon } from '../../src/components/TabIcons';
import { colors } from '../../src/constants/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '今日',
          // 今日の画面は、画面の中に大きな見出しを持つ（画面案 v2）
          headerShown: false,
          tabBarIcon: ({ color }) => <TodayIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="tomorrow"
        options={{ title: '明日', tabBarIcon: ({ color }) => <TomorrowIcon color={color} /> }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'カレンダー',
          // 画面の中に大きな見出しと月の切り替えを持つ
          headerShown: false,
          tabBarIcon: ({ color }) => <CalendarIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="logs"
        options={{ title: '記録', tabBarIcon: ({ color }) => <LogsIcon color={color} /> }}
      />
    </Tabs>
  );
}
