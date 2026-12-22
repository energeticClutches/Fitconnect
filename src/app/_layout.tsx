import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SofiaSans_400Regular } from '@expo-google-fonts/sofia-sans/400Regular';
import { SofiaSans_500Medium } from '@expo-google-fonts/sofia-sans/500Medium';
import { SofiaSans_600SemiBold } from '@expo-google-fonts/sofia-sans/600SemiBold';
import { SofiaSans_700Bold } from '@expo-google-fonts/sofia-sans/700Bold';
import { SofiaSansExtraCondensed_700Bold } from '@expo-google-fonts/sofia-sans-extra-condensed/700Bold';
import { SofiaSansExtraCondensed_800ExtraBold } from '@expo-google-fonts/sofia-sans-extra-condensed/800ExtraBold';
import { useStore } from '../core/store';
import { configureRestNotifications } from '../core/restNotifications';
import { syncReminders } from '../data/reminders';
import { Btn, OverlayHost, ThemeProvider, Txt, font, space, useTheme } from '../design';
import { AppLock } from '../ui/AppLock';

SplashScreen.preventAutoHideAsync();

/** Opens the database and loads the profile. The splash stays up for exactly this long. */
const boot = (): boolean => {
  try {
    useStore.getState().bootstrap();
    return true;
  } catch (e) {
    console.error('FitConnect could not open its database', e);
    return false;
  }
};

export default function RootLayout() {
  const [ready, setReady] = useState(boot);
  const [fontsLoaded, fontError] = useFonts({
    [font.regular]: SofiaSans_400Regular,
    [font.medium]: SofiaSans_500Medium,
    [font.semibold]: SofiaSans_600SemiBold,
    [font.bold]: SofiaSans_700Bold,
    [font.figure]: SofiaSansExtraCondensed_700Bold,
    [font.figureHeavy]: SofiaSansExtraCondensed_800ExtraBold,
  });
  const painted = fontsLoaded || !!fontError;

  useEffect(() => {
    if (painted) void SplashScreen.hideAsync();
  }, [painted]);

  useEffect(() => {
    void configureRestNotifications();
    void syncReminders();
  }, []);

  if (!painted) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {ready ? <App /> : <BootFailed onRetry={() => setReady(boot())} />}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function App() {
  const { c, dark } = useTheme();
  const hasProfile = useStore((s) => !!s.user && !!s.latestStats);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <AppLock>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'slide_from_right', animationDuration: 220 }}>
          <Stack.Screen name="index" options={{ animation: 'none' }} />
          <Stack.Protected guard={!hasProfile}>
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={hasProfile}>
            <Stack.Screen name="(tabs)" options={{ gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="workout" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="summary" options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
            <Stack.Screen name="builder" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="exercises/new" options={{ animation: 'slide_from_bottom' }} />
          </Stack.Protected>
        </Stack>
      </AppLock>
      <OverlayHost />
    </View>
  );
}

/** Reached only if SQLite cannot be opened. Nothing is reset or deleted. */
function BootFailed({ onRetry }: { onRetry: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center', padding: space.xl, gap: space.md }}>
      <Txt v="title">Your data could not be opened</Txt>
      <Txt c="textMuted">Nothing has been deleted. This is usually a full phone: free some storage, then try again.</Txt>
      <Btn title="Try again" onPress={onRetry} />
    </View>
  );
}
