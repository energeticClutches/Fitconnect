import React, { useEffect, useState } from 'react';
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

/**
 * Minimum time the brand mark stays on screen. Long enough to register, short
 * enough that a warm start does not feel padded.
 */
const MIN_SPLASH_MS = 1100;

export default function SplashScreen() {
  const router = useRouter();
  const bootstrap = useStore(state => state.bootstrap);
  
  // Animation Values.
  // Lazy useState rather than useRef: reading `ref.current` during render breaks
  // React's rules (and the react-hooks/refs rule). This creates each Animated value
  // exactly once and is safe to read while rendering.
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const [loadWidthAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    // 1. Trigger initial heavy boot haptic
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}

    // 2. Setup pulse animation for the logo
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

    // 3. Run database initialization, then leave as soon as both the work and a
    //    minimum brand dwell are done.
    //
    //    This screen previously navigated on a flat 2800ms timer that ignored
    //    bootstrap() entirely: a fast device sat waiting on nothing, and any
    //    slowdown in migrations would have let the app navigate before the store
    //    was populated, sending a returning user to the sign-in screen. Gating on
    //    readiness fixes the correctness half; the floor keeps the splash from
    //    flashing past too quickly to read.
    let cancelled = false;
    const startedAt = Date.now();

    try {
      bootstrap();
    } catch (e) {
      // A failed bootstrap must still release the user rather than strand them
      // on the splash; 'auth' is the safe destination when there is no user.
      console.warn('Bootstrap failed', e);
    }

    const elapsed = Date.now() - startedAt;
    const remaining = Math.max(0, MIN_SPLASH_MS - elapsed);

    // Run the progress bar over the time actually left, so it finishes as the
    // screen leaves instead of completing early and then idling.
    Animated.timing(loadWidthAnim, {
      toValue: 1,
      duration: Math.max(remaining, 250),
      useNativeDriver: false,
    }).start();

    const timer = setTimeout(() => {
      if (cancelled) return;
      const currentUser = useStore.getState().user;
      router.replace(currentUser ? '/(tabs)/home' : '/auth');
    }, remaining);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // A mount-once boot sequence. `bootstrap` and `router` are stable, and the two
    // Animated values are created once by lazy useState; re-running on any of them
    // would restart the splash timer and re-initialise the database mid-navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
              fill={Colors.surface} 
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
    backgroundColor: Colors.background, // Deep OLED Black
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
    color: Colors.text,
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
    backgroundColor: Colors.surfaceContainerHighest,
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
