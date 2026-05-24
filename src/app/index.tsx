import React, { useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  Animated, 
  Platform 
} from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Rect, Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useStore } from '../core/store';
import { Colors, Rounded, Typography, Spacing } from '../constants/theme';

export default function SplashScreen() {
  const router = useRouter();
  const bootstrap = useStore(state => state.bootstrap);
  const user = useStore(state => state.user);
  
  // Animation Values
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const loadWidthAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 1. Trigger initial heavy boot haptic
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {}

    // 2. Run database initialization
    bootstrap();

    // 3. Setup pulse animation for the logo
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1.0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // 4. Setup loader progress animation
    Animated.timing(loadWidthAnim, {
      toValue: 1,
      duration: 2500,
      useNativeDriver: false,
    }).start();

    // 5. Navigate after delay
    const timer = setTimeout(() => {
      // Re-fetch user from current state to verify
      const currentUser = useStore.getState().user;
      if (currentUser) {
        router.replace('/(tabs)/home');
      } else {
        router.replace('/auth');
      }
    }, 2800);

    return () => clearTimeout(timer);
  }, []);

  const progressWidth = loadWidthAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.container}>
      {/* Subtle Noise/Texture Overlay background */}
      <View style={styles.textureOverlay} />
      
      {/* Central Branding */}
      <View style={styles.brandingContainer}>
        {/* Animated Logo Frame */}
        <Animated.View style={[
          styles.logoWrapper,
          { transform: [{ scale: pulseAnim }] }
        ]}>
          <Svg width={88} height={88} viewBox="0 0 88 88" fill="none">
            <Rect 
              x={0.5} 
              y={0.5} 
              width={87} 
              height={87} 
              rx={23.5} 
              fill="#1E1E1E" 
              fillOpacity={0.6} 
              stroke="rgba(255, 255, 255, 0.15)"
            />
            {/* Geometric F */}
            <Path 
              d="M28 26H56V34H38V42H52V50H38V62H28V26Z" 
              fill={Colors.primary} 
            />
            {/* Pulse overlays */}
            <Path 
              d="M58 26L64 34L58 42L64 50L58 58" 
              stroke={Colors.primary} 
              strokeWidth={3} 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              opacity={0.5}
            />
          </Svg>
        </Animated.View>
        
        {/* Title */}
        <Text style={styles.title}>FitConnect</Text>
      </View>

      {/* Bottom Loading Progress Indicator */}
      <View style={styles.loadingContainer}>
        <View style={styles.progressBarBg}>
          <Animated.View style={[styles.progressBarFill, { width: progressWidth }]} />
        </View>
        <Text style={styles.microcopy}>Initializing local performance engine</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000', // Deep OLED Black
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xl * 2,
    paddingHorizontal: Spacing.marginMobile,
  },
  textureOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'transparent',
    opacity: 0.02,
  },
  brandingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.md,
  },
  logoWrapper: {
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 25,
      },
    }),
  },
  title: {
    ...Typography.displayLg,
    color: '#ffffff',
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -2.0,
  },
  loadingContainer: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.sm,
    maxWidth: 240,
  },
  progressBarBg: {
    height: 2,
    width: 120,
    backgroundColor: '#353534',
    borderRadius: Rounded.full,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  microcopy: {
    ...Typography.labelSm,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1.0,
    textAlign: 'center',
    opacity: 0.8,
  },
});
