import React, { useEffect } from 'react';
import { ColorValue, StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Colors, Motion, Overlay, Rounded, Spacing, Typography } from '../../constants/theme';

/**
 * A tab icon that lifts into a filled pill when selected.
 *
 * A tint swap alone gives no sense of travel between tabs, so the bar reads as
 * three static glyphs that happen to change colour. The pill grows from the
 * centre and the icon lifts a couple of pixels, which makes the selection feel
 * like it moved rather than merely recoloured. Both run on the UI thread, so the
 * bar stays fluid while the incoming screen does its SQLite reads.
 */
function TabIcon({
  name,
  focused,
  color,
}: {
  name: React.ComponentProps<typeof MaterialIcons>['name'];
  focused: boolean;
  color: ColorValue;
}) {
  const active = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    active.value = focused
      ? withSpring(1, Motion.spring.entrance)
      : withTiming(0, { duration: Motion.duration.fast });
  }, [focused, active]);

  const pillStyle = useAnimatedStyle(() => ({
    opacity: active.value,
    transform: [{ scaleX: 0.6 + active.value * 0.4 }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -active.value * 1.5 }],
  }));

  return (
    <View style={styles.iconSlot}>
      <Animated.View style={[styles.pill, pillStyle]} />
      <Animated.View style={iconStyle}>
        <MaterialIcons name={name} size={22} color={color} />
      </Animated.View>
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.surfaceDim,
          borderTopColor: Overlay.hairline,
          borderTopWidth: 1,
          height: 66 + insets.bottom,
          paddingBottom: Math.max(Spacing.xs, insets.bottom),
          paddingTop: Spacing.xs,
          elevation: 0,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textTertiary,
        tabBarLabelStyle: {
          ...Typography.labelSm,
          fontSize: 10,
          textTransform: 'uppercase',
          letterSpacing: 0.8,
        },
      }}
      screenListeners={{
        tabPress: () => {
          try {
            Haptics.selectionAsync();
          } catch {
            // Devices without a haptic motor must still switch tabs.
          }
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="home" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="workouts"
        options={{
          title: 'Workouts',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="fitness-center" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="settings" color={color} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconSlot: {
    width: 56,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    ...StyleSheet.absoluteFill,
    borderRadius: Rounded.full,
    backgroundColor: Overlay.primarySoft,
  },
});
