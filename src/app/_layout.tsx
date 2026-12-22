import React, { useEffect } from 'react';
import { Colors, Motion } from '../constants/theme';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_900Black } from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import { configureRestNotifications } from '../core/restNotifications';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'Inter-Regular': Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
    // Referenced by the hero metrics (step count, session totals). Without it the
    // heaviest numerals in the app silently fell back to the system face.
    'Inter-Black': Inter_900Black,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  // The handler and the Android channel must exist before any rest alert can be
  // scheduled. Permission is not requested here -- that happens when the user
  // first starts a rest period, where the prompt has visible context.
  useEffect(() => {
    void configureRestNotifications();
  }, []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background },
          // One transition for the whole app. Leaving this to the platform
          // default meant pushes and modals each animated differently depending
          // on OS version, which is the kind of inconsistency that reads as
          // unfinished even when no single screen looks wrong.
          animation: 'slide_from_right',
          animationDuration: Motion.duration.base,
          // Pure black on both sides of the transition: without this the
          // navigator flashes its own light background between screens.
          navigationBarColor: Colors.background,
        }}
      >
        {/* Splash screen is index.tsx, shown first. It hands off to the app
            rather than being navigated to, so it fades instead of sliding. */}
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        
        {/* Auth profile initialization screen */}
        <Stack.Screen name="auth" options={{ gestureEnabled: false, animation: 'fade' }} />
        
        {/* Main Tab bar workspace */}
        <Stack.Screen name="(tabs)" options={{ gestureEnabled: false, animation: 'fade' }} />
        
        {/* Active workout logging screen */}
        <Stack.Screen name="active-session" options={{ gestureEnabled: false }} />
        
        {/* Completion celebration screen. Arrives from below like a reward
            rather than sliding in like another page in a stack. */}
        <Stack.Screen
          name="completion"
          options={{ gestureEnabled: false, animation: 'slide_from_bottom' }}
        />

        {/* Smart Workout Builder screens */}
        <Stack.Screen
          name="workout-builder"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="generated-workout"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
      </Stack>
      </View>
    </SafeAreaProvider>
  );
}
