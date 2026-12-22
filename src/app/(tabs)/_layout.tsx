import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, font, haptic, useTheme } from '../../design';
import type { IconName } from '../../design';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'today', title: 'Today', icon: 'today' },
  { name: 'train', title: 'Train', icon: 'train' },
  { name: 'progress', title: 'Progress', icon: 'progress' },
  { name: 'fuel', title: 'Fuel', icon: 'fuel' },
  { name: 'profile', title: 'Profile', icon: 'profile' },
];

export default function TabsLayout() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.bg },
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, borderTopWidth: 1, elevation: 0, height: 62 + insets.bottom, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 12 },
        tabBarHideOnKeyboard: true,
      }}
      screenListeners={{ tabPress: () => haptic('select') }}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title, tabBarIcon: ({ focused }) => <Icon name={t.icon} size={24} color={focused ? 'primary' : 'textMuted'} /> }} />
      ))}
    </Tabs>
  );
}
