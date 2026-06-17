import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'Inter-Regular': Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: '#000000' }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#000000' },
        }}
      >
        {/* Splash screen is index.tsx, shown first */}
        <Stack.Screen name="index" />
        
        {/* Auth profile initialization screen */}
        <Stack.Screen name="auth" options={{ gestureEnabled: false }} />
        
        {/* Main Tab bar workspace */}
        <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
        
        {/* Active workout logging screen */}
        <Stack.Screen name="active-session" options={{ gestureEnabled: false }} />
        
        {/* Plate Calculator (standard bottom-sheet modal style) */}
        <Stack.Screen 
          name="plate-calculator" 
          options={{ 
            presentation: 'modal',
            animation: 'slide_from_bottom'
          }} 
        />
        
        {/* Completion celebration screen */}
        <Stack.Screen name="completion" options={{ gestureEnabled: false }} />

        {/* Smart Workout Builder screens */}
        <Stack.Screen name="workout-builder" options={{ presentation: 'modal' }} />
        <Stack.Screen name="generated-workout" options={{ presentation: 'modal' }} />
      </Stack>
      </View>
    </SafeAreaProvider>
  );
}
