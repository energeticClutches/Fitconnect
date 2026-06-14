import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function RootLayout() {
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
