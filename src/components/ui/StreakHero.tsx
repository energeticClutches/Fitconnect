import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Overlay, Rounded, Spacing, TabularNums, Typography } from '../../constants/theme';
import { AnimatedNumber, Reveal, Touchable } from '../../shared';
import type { WeekDay, WeekDayStatus } from '../../core/streak';


/** Outer flame body. Drawn in a 32x40 box with its base at y=40. */
const FLAME_OUTER =
  'M16 2c3 6 4 7 7 11c2.5 3.4 3 6 3 9c0 6-4.5 11-10 11S6 28 6 22c0-3 1-5.5 2.6-7.6C10 12 11 9.5 11 6.5c1.8 1.8 2.8 3.6 3.4 5.6C15 9 15.4 5.5 16 2z';

/** Mid body. Sits inside the outer shape and moves against it. */
const FLAME_MID =
  'M16 12c2 4 2.7 4.8 4.6 7.4c1.6 2.2 2 4 2 5.9c0 4-3 7.3-6.6 7.3S9.4 29.3 9.4 25.3c0-2 .7-3.7 1.8-5.1C13 17.8 14.6 15.2 16 12z';

/**
 * Hotter core. Deliberately small and low in the body: an earlier version filled
 * most of the outer shape, so the paths read as nested teardrops rather than as
 * a flame with a bright base.
 */
const FLAME_INNER =
  'M16 21c1.2 2.2 1.9 3 2.8 4.4c.8 1.2 1.1 2.2 1.1 3.2c0 2.3-1.7 4.2-3.9 4.2s-3.9-1.9-3.9-4.2c0-1.2.5-2.2 1.3-3.1C14.4 24.1 15.4 22.9 16 21z';

const TAU = Math.PI * 2;
/** One full cycle of the driver. Every frequency below is an integer multiple. */
const CYCLE_MS = 6000;

/** Artwork aspect: the flame paths are drawn in a 32x40 box. */
const FLAME_RATIO = 0.8;

/**
 * A flame that keeps burning.
 *
 * Three stacked bodies — outer, mid and a hot core — over a breathing halo, with
 * a bright base and embers drifting up off the tip. Each body scales and leans
 * from its own base rather than its centre, so the shape licks upward instead of
 * pulsing like a heartbeat.
 *
 * All of it comes off a single linear driver rather than a stack of separate
 * springs. Every frequency is an integer multiple of that driver, so the loop
 * closes seamlessly at the wrap point, while combining primes (2, 3, 5, 7) makes
 * the composite motion long enough that it never reads as a repeating animation.
 * One timer also costs less than seven.
 *
 * The motion is applied to React Native views with the SVG paths sitting static
 * inside them, NOT to the SVG nodes themselves. Animating react-native-svg's own
 * transform props — whether as a string or as scaleX/originY numbers — routes
 * its prop parsing through Reanimated's value unpacker on the UI thread, where
 * it is not a worklet, and throws "[Worklets] Tried to synchronously call a
 * non-worklet function `invalidTransform`". View transforms are worklet-safe.
 *
 * Runs on the UI thread, so it keeps burning while JS is blocked on a
 * synchronous SQLite read — which is exactly when this screen does its work.
 */
function Flame({ size = 46 }: { size?: number }) {
  const t = useSharedValue(0);
  const w = size * FLAME_RATIO;
  const h = size;

  // Burns only while this screen is the one being looked at.
  //
  // The loop is infinite and Home stays mounted behind the other tabs, so
  // without this the flame kept the UI thread and the display busy for a screen
  // nobody was on.
  //
  // Focus is mirrored into state and the animation driven from a plain effect,
  // rather than started inside useFocusEffect directly: that hook needs a
  // useCallback, and listing the shared value among its dependencies counts as
  // passing it to a hook, which the compiler forbids modifying afterwards.
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  useEffect(() => {
    if (!focused) return;
    t.value = withRepeat(withTiming(1, { duration: CYCLE_MS, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(t);
  }, [focused, t]);

  /** Scale and lean about the bottom edge: drop the origin, transform, restore. */
  const fromBase = (scaleY: number, scaleX: number, deg: number) => {
    'worklet';
    return [
      { translateY: h / 2 },
      { rotate: `${deg}deg` },
      { scaleY },
      { scaleX },
      { translateY: -h / 2 },
    ];
  };

  const outerStyle = useAnimatedStyle(() => {
    const a = t.value * TAU;
    const sy = 1 + 0.055 * Math.sin(a * 3) + 0.022 * Math.sin(a * 7);
    // Widen slightly as it shortens, so the body conserves its apparent volume.
    return { transform: fromBase(sy, 1 + (1 - sy) * 0.6, 2.4 * Math.sin(a * 2) + 1.1 * Math.sin(a * 5)) };
  });

  const midStyle = useAnimatedStyle(() => {
    const a = t.value * TAU;
    const sy = 1 + 0.075 * Math.sin(a * 5 + 1.1);
    return {
      opacity: 0.85 + 0.15 * Math.sin(a * 5),
      transform: fromBase(sy, 1 + (1 - sy) * 0.5, -1.8 * Math.sin(a * 3 + 0.6)),
    };
  });

  const coreStyle = useAnimatedStyle(() => {
    const a = t.value * TAU;
    const sy = 1 + 0.11 * Math.sin(a * 7 + 2);
    return {
      opacity: 0.88 + 0.12 * Math.sin(a * 7),
      transform: fromBase(sy, 1 + (1 - sy) * 0.7, 0),
    };
  });

  // A slow halo standing in for the light a flame throws.
  const haloStyle = useAnimatedStyle(() => {
    const a = t.value * TAU;
    return { opacity: 0.1 + 0.045 * Math.sin(a * 2), transform: [{ scale: 1 + 0.07 * Math.sin(a * 2) }] };
  });

  // The hottest point sits at the base, not the tip.
  const baseStyle = useAnimatedStyle(() => {
    const a = t.value * TAU;
    return {
      opacity: 0.45 + 0.25 * Math.sin(a * 5 + 0.4),
      transform: [{ scaleX: 1 + 0.18 * Math.sin(a * 3) }],
    };
  });

  // Embers rise, drift sideways and fade, staggered by phase offset. The opacity
  // envelope is a half sine, so each one is invisible at both ends of its cycle
  // and the wrap point never shows.
  const ember1 = useAnimatedStyle(() => {
    const p = (t.value * 2) % 1;
    return { opacity: Math.sin(p * Math.PI) * 0.85, transform: [{ translateY: -p * h * 0.42 }, { translateX: 2.4 * Math.sin(p * Math.PI * 1.5) }] };
  });
  const ember2 = useAnimatedStyle(() => {
    const p = (t.value * 2 + 0.45) % 1;
    return { opacity: Math.sin(p * Math.PI) * 0.75, transform: [{ translateY: -p * h * 0.46 }, { translateX: -2.8 * Math.sin(p * Math.PI * 1.5) }] };
  });
  const ember3 = useAnimatedStyle(() => {
    const p = (t.value * 3 + 0.75) % 1;
    return { opacity: Math.sin(p * Math.PI) * 0.65, transform: [{ translateY: -p * h * 0.4 }, { translateX: 1.8 * Math.sin(p * Math.PI * 1.5) }] };
  });

  const layer = { position: 'absolute' as const, left: 0, top: 0, width: w, height: h };

  return (
    <View style={{ width: w, height: h }}>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: w * 0.1,
            top: h * 0.3,
            width: w * 0.8,
            height: w * 0.8,
            borderRadius: w * 0.4,
            backgroundColor: Colors.primary,
          },
          haloStyle,
        ]}
      />

      <Animated.View style={[layer, outerStyle]}>
        <Svg width={w} height={h} viewBox="0 0 32 40">
          <Path d={FLAME_OUTER} fill={Colors.primary} />
        </Svg>
      </Animated.View>

      <Animated.View style={[layer, midStyle]}>
        <Svg width={w} height={h} viewBox="0 0 32 40">
          <Path d={FLAME_MID} fill="#dcff62" />
        </Svg>
      </Animated.View>

      <Animated.View style={[layer, coreStyle]}>
        <Svg width={w} height={h} viewBox="0 0 32 40">
          <Path d={FLAME_INNER} fill="#f7ffd4" />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: w * 0.34,
            top: h * 0.74,
            width: w * 0.32,
            height: h * 0.1,
            borderRadius: h * 0.05,
            backgroundColor: '#ffffff',
          },
          baseStyle,
        ]}
      />

      {[
        { st: ember1, x: 0.3, c: Colors.primary, d: 2.4 },
        { st: ember2, x: 0.62, c: '#dcff62', d: 2 },
        { st: ember3, x: 0.46, c: '#f7ffd4', d: 1.7 },
      ].map((e, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: w * e.x,
              top: h * 0.42,
              width: e.d,
              height: e.d,
              borderRadius: e.d / 2,
              backgroundColor: e.c,
            },
            e.st,
          ]}
        />
      ))}
    </View>
  );
}

const DAY_LETTERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const STATUS_ICON: Record<WeekDayStatus, React.ComponentProps<typeof MaterialIcons>['name']> = {
  done: 'check',
  today: 'radio-button-unchecked',
  missed: 'close',
  rest: 'remove',
  upcoming: 'fitness-center',
};

function DayBox({ day, label, onPress }: { day: WeekDay; label: string; onPress: (d: WeekDay) => void }) {
  const { status } = day;

  const box =
    status === 'done'
      ? { backgroundColor: Colors.primary, borderColor: Colors.primary }
      : status === 'today'
        ? { backgroundColor: 'transparent', borderColor: Colors.primary }
        : status === 'missed'
          ? { backgroundColor: Overlay.errorSoft, borderColor: Overlay.errorBorder }
          : status === 'upcoming'
            ? { backgroundColor: Colors.surfaceDim, borderColor: Overlay.primaryBorder }
            : { backgroundColor: Colors.surfaceDim, borderColor: Colors.surfaceContainerHigh };

  const ink =
    status === 'done'
      ? Colors.textFixedDark
      : status === 'today'
        ? Colors.primary
        : status === 'missed'
          ? Colors.error
          : status === 'upcoming'
            ? Colors.outline
            : Colors.outlineVariant;

  const labelColor =
    status === 'done' || status === 'today'
      ? Colors.primary
      : status === 'missed'
        ? Colors.error
        : status === 'upcoming'
          ? Colors.textSecondary
          : Colors.textTertiary;

  return (
    <View style={styles.dayInner}>
      <Text style={[styles.dayLabel, { color: labelColor }]}>{label}</Text>
      <Touchable
        style={[styles.dayBox, box]}
        haptic="selection"
        onPress={() => onPress(day)}
        accessibilityLabel={`${label}, ${status}`}
      >
        <MaterialIcons name={STATUS_ICON[status]} size={16} color={ink} />
      </Touchable>
    </View>
  );
}

interface StreakHeroProps {
  current: number;
  longest: number;
  week: WeekDay[];
  message: string;
  onDayPress: (day: WeekDay) => void;
}

/**
 * Replaces the 30-day grid.
 *
 * The grid rendered eleven missed days at full intensity and two wins, so its
 * loudest repeated message was failure. This leads with the run the user is
 * protecting and reduces the week to seven cells, where a rest day reads as a
 * rest day rather than a miss.
 */
export function StreakHero({ current, longest, week, message, onDayPress }: StreakHeroProps) {
  const isRecord = current > 0 && current >= longest;

  return (
    <View style={styles.wrap}>
      <Reveal index={0}>
        <View style={styles.flameRing}>
          <Flame size={46} />
        </View>
      </Reveal>

      {/* Counts up rather than appearing: the figure is the point of the screen,
          and a number that arrives already settled reads as static text. */}
      <AnimatedNumber value={current} style={styles.count} separator={false} />
      <Reveal index={1}>
        <Text style={styles.countLabel}>{current === 1 ? 'Day streak' : 'Day streak'}</Text>
      </Reveal>
      <Reveal index={2}>
        <Text style={styles.message}>{message}</Text>
      </Reveal>

      {isRecord ? (
        <View style={styles.recordPill}>
          <MaterialIcons name="emoji-events" size={12} color={Colors.primary} />
          <Text style={styles.recordText}>Longest yet</Text>
        </View>
      ) : longest > current ? (
        <Text style={styles.best}>Best: {longest} days</Text>
      ) : null}

      <View style={styles.week}>
        {week.map((day, i) => (
          <Reveal key={day.date} index={i + 3} style={styles.dayCol}>
            <DayBox day={day} label={DAY_LETTERS[i]} onPress={onDayPress} />
          </Reveal>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.base,
  },
  flameRing: {
    width: 74,
    height: 74,
    borderRadius: Rounded.full,
    backgroundColor: Overlay.primaryFaint,
    borderWidth: 1,
    borderColor: Overlay.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  count: {
    ...Typography.displayLg,
    ...TabularNums,
    color: Colors.text,
    lineHeight: 52,
  },
  countLabel: {
    ...Typography.titleMd,
    color: Colors.text,
    marginTop: Spacing.base,
  },
  message: {
    ...Typography.bodySm,
    color: Colors.textTertiary,
    marginTop: 2,
    textAlign: 'center',
  },
  recordPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: Spacing.xs,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Rounded.full,
    backgroundColor: Overlay.primarySoft,
    borderWidth: 1,
    borderColor: Overlay.primaryBorder,
  },
  recordText: {
    ...Typography.labelSm,
    color: Colors.primary,
  },
  best: {
    ...Typography.labelSm,
    color: Colors.outline,
    marginTop: Spacing.xs,
  },
  week: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    marginTop: Spacing.md,
    gap: 6,
  },
  dayCol: {
    flex: 1,
  },
  dayInner: {
    alignItems: 'center',
  },
  dayLabel: {
    ...Typography.labelSm,
    fontSize: 11,
    marginBottom: 6,
  },
  dayBox: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: Rounded.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
