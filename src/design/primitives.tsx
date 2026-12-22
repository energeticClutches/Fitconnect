import React, { useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AccessibilityRole, AccessibilityState, StyleProp, TextProps, TextStyle, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { useStyles, useTheme } from './theme';
import { motion, radius, space, TOUCH, type } from './tokens';
import type { ColorName, Palette, TypeVariant } from './tokens';

const FIGURES = new Set<TypeVariant>(['display', 'title', 'heading', 'figureXl', 'figureLg', 'figure']);

interface TxtProps extends TextProps {
  v?: TypeVariant;
  c?: ColorName;
  center?: boolean;
  style?: StyleProp<TextStyle>;
}

/** Every piece of text in the app. Figures are tabular so a changing number never shifts its row. */
export function Txt({ v = 'body', c: color = 'text', center, style, ...rest }: TxtProps) {
  const { c } = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={FIGURES.has(v) ? 1.25 : 1.6}
      {...rest}
      style={[type[v], { color: c[color] }, FIGURES.has(v) && styles.tabular, center && styles.center, style]}
    />
  );
}

export type HapticKind = 'light' | 'select' | 'success' | 'warning' | 'none';

export const haptic = (kind: HapticKind) => {
  if (kind === 'none' || Platform.OS === 'web') return;
  const run =
    kind === 'select' ? Haptics.selectionAsync()
      : kind === 'light' ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        : Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  // Some devices have no motor; the action itself must not depend on it.
  run.catch(() => undefined);
};

interface TapProps {
  onPress?: () => void;
  onLongPress?: () => void;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  label?: string;
  hint?: string;
  role?: AccessibilityRole;
  state?: AccessibilityState;
  disabled?: boolean;
  buzz?: HapticKind;
  hitSlop?: number;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Everything tappable: dims a touch when held, and says what it is to a screen reader. */
export function Tap({ onPress, onLongPress, children, style, label, hint, role = 'button', state, disabled, buzz = 'none', hitSlop }: TapProps) {
  const [press] = useState(() => new Animated.Value(1));
  const to = (value: number) => Animated.timing(press, { toValue: value, duration: motion.fast, useNativeDriver: true }).start();
  return (
    <AnimatedPressable
      onPress={onPress && (() => { haptic(buzz); onPress(); })}
      onLongPress={onLongPress && (() => { haptic('light'); onLongPress(); })}
      onPressIn={() => to(0.6)}
      onPressOut={() => to(1)}
      disabled={disabled}
      hitSlop={hitSlop}
      accessible
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled, ...state }}
      style={[style, { opacity: press }]}
    >
      {children}
    </AnimatedPressable>
  );
}

type BtnKind = 'primary' | 'plain' | 'quiet' | 'danger' | 'success';

interface BtnProps {
  title: string;
  onPress: () => void;
  kind?: BtnKind;
  icon?: IconName;
  small?: boolean;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  label?: string;
}

const INK: Record<BtnKind, ColorName> = { primary: 'onPrimary', plain: 'text', quiet: 'primary', danger: 'danger', success: 'onSuccess' };

export function Btn({ title, onPress, kind = 'primary', icon, small, disabled, busy, style, label }: BtnProps) {
  const s = useStyles(sheet);
  const off = disabled || busy;
  const ink = off && kind !== 'quiet' ? 'textFaint' : INK[kind];
  return (
    <View style={style}>
      <Tap
        onPress={onPress}
        disabled={off}
        buzz="light"
        label={label ?? title}
        state={{ busy }}
        style={[s.btn, small && s.btnSmall, kind === 'primary' && s.primary, kind === 'success' && s.success, (kind === 'plain' || kind === 'danger') && s.plain, off && kind !== 'quiet' && s.off]}
      >
        {icon ? <Icon name={icon} size={small ? 18 : 20} color={ink} /> : null}
        <Txt v={small ? 'smallStrong' : 'bodyStrong'} c={ink} numberOfLines={1}>{busy ? 'Working' : title}</Txt>
      </Tap>
    </View>
  );
}

export function IconBtn({ name, label, onPress, color = 'text', filled }: { name: IconName; label: string; onPress: () => void; color?: ColorName; filled?: boolean }) {
  const s = useStyles(sheet);
  return (
    <Tap onPress={onPress} label={label} buzz="light" style={[s.iconBtn, filled && s.iconBtnFilled]}>
      <Icon name={name} color={color} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },
});

const sheet = (c: Palette) => ({
  btn: {
    minHeight: 54, borderRadius: radius.sm, paddingHorizontal: space.lg, flexDirection: 'row' as const,
    alignItems: 'center' as const, justifyContent: 'center' as const, gap: space.xs,
  },
  btnSmall: { minHeight: 40, paddingHorizontal: space.sm },
  primary: { backgroundColor: c.primaryFill },
  success: { backgroundColor: c.successFill },
  plain: { borderWidth: 1, borderColor: c.lineStrong },
  off: { backgroundColor: c.sunken, borderWidth: 0 },
  iconBtn: { width: TOUCH, height: TOUCH, alignItems: 'center' as const, justifyContent: 'center' as const, borderRadius: radius.sm },
  iconBtnFilled: { backgroundColor: c.raised, borderWidth: 1, borderColor: c.line },
});
