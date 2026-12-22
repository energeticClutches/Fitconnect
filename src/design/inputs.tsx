import React, { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import type { StyleProp, TextInputProps, TextStyle } from 'react-native';
import { Icon } from './Icon';
import { Tap, Txt } from './primitives';
import { useStyles, useTheme } from './theme';
import { font, radius, space, TOUCH, type } from './tokens';
import type { ColorName, Palette } from './tokens';

export function Field({ label, error, hint, ...rest }: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const s = useStyles(sheet);
  const { c, dark } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.field}>
      <Txt v="smallStrong" c="textMuted">{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.textFaint}
        keyboardAppearance={dark ? 'dark' : 'light'}
        maxFontSizeMultiplier={1.6}
        {...rest}
        onFocus={(e) => { setFocused(true); rest.onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); rest.onBlur?.(e); }}
        style={[s.input, rest.multiline && s.multiline, focused && s.inputFocused, !!error && s.inputError]}
      />
      {error ? <Txt v="small" c="danger" accessibilityLiveRegion="polite">{error}</Txt> : hint ? <Txt v="small" c="textMuted">{hint}</Txt> : null}
    </View>
  );
}

interface NumFieldProps {
  /** The committed value, shown whenever the field is not being edited. */
  value: number;
  onCommit: (value: number) => void;
  /** Whole numbers only (reps), versus fractional loads (weight). */
  decimal?: boolean;
  /** Ghosted figure, shown while the field is empty. */
  placeholder?: string;
  label: string;
  style?: StyleProp<TextStyle>;
  color?: ColorName;
}

/**
 * A number field that lets you actually type a number.
 *
 * The raw text belongs to the user while they are editing; it is parsed for the model
 * but never written back from it, so "2." can become "2.5" and a cleared field stays
 * clear. The display is taken from the model again on blur.
 */
export function NumField({ value, onCommit, decimal, placeholder = '0', label, style, color = 'text' }: NumFieldProps) {
  const s = useStyles(sheet);
  const { c, dark } = useTheme();
  const [text, setText] = useState<string | null>(null);

  const change = (raw: string) => {
    // A comma is a decimal point: several keyboards offer only that key.
    let cleaned = raw.replace(/,/g, '.').replace(decimal ? /[^0-9.]/g : /[^0-9]/g, '');
    const dot = cleaned.indexOf('.');
    if (dot !== -1) cleaned = cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '');
    setText(cleaned);
    const parsed = parseFloat(cleaned);
    onCommit(Number.isFinite(parsed) ? parsed : 0);
  };

  return (
    <TextInput
      style={[s.num, { color: c[color] }, text !== null && s.numFocused, style]}
      value={text ?? (value ? String(value) : '')}
      onChangeText={change}
      onFocus={() => setText(value ? String(value) : '')}
      onBlur={() => setText(null)}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      keyboardAppearance={dark ? 'dark' : 'light'}
      placeholder={placeholder}
      placeholderTextColor={c.textFaint}
      selectTextOnFocus
      maxLength={7}
      maxFontSizeMultiplier={1.25}
      accessibilityLabel={label}
      accessibilityHint={placeholder !== '0' ? `Suggested ${placeholder}` : undefined}
    />
  );
}

/** A labelled number with its unit, for forms. */
export function NumRow({ label, unit, ...rest }: NumFieldProps & { unit?: string }) {
  const s = useStyles(sheet);
  return (
    <View style={s.numRow}>
      <Txt v="bodyStrong" style={s.fill}>{label}</Txt>
      <NumField label={label} {...rest} style={s.numRowInput} />
      {unit ? <Txt v="small" c="textMuted" style={s.unit}>{unit}</Txt> : null}
    </View>
  );
}

export function StepperRow({ label, detail, value, display, onChange, min, max, step = 1 }: {
  label: string; detail?: string; value: number; display?: string; onChange: (v: number) => void; min: number; max: number; step?: number;
}) {
  const s = useStyles(sheet);
  const shown = display ?? String(value);
  return (
    <View style={s.numRow}>
      <View style={s.fill}>
        <Txt v="bodyStrong">{label}</Txt>
        {detail ? <Txt v="small" c="textMuted">{detail}</Txt> : null}
      </View>
      <Tap label={`Lower ${label}`} buzz="select" disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} style={s.step}>
        <Icon name="minus" size={18} color={value <= min ? 'textFaint' : 'text'} />
      </Tap>
      <Txt v="figure" center style={s.stepValue} accessibilityLabel={`${label} ${shown}`}>{shown}</Txt>
      <Tap label={`Raise ${label}`} buzz="select" disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))} style={s.step}>
        <Icon name="plus" size={18} color={value >= max ? 'textFaint' : 'text'} />
      </Tap>
    </View>
  );
}

export function SwitchRow({ label, detail, value, onChange, disabled }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const s = useStyles(sheet);
  return (
    <Tap role="switch" state={{ checked: value }} disabled={disabled} buzz="select" onPress={() => onChange(!value)} style={s.numRow} label={label} hint={detail}>
      <View style={s.fill}>
        <Txt v="bodyStrong" c={disabled ? 'textFaint' : 'text'}>{label}</Txt>
        {detail ? <Txt v="small" c="textMuted">{detail}</Txt> : null}
      </View>
      <View style={[s.track, value && s.trackOn]}><View style={[s.knob, value && s.knobOn]} /></View>
    </Tap>
  );
}

/** Two to four exclusive options that fit on one line. */
export function Segmented<T extends string | number>({ options, value, onChange, label }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string;
}) {
  const s = useStyles(sheet);
  return (
    <View style={s.segmented} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <View key={String(o.value)} style={s.fill}>
            <Tap role="radio" state={{ checked: on }} buzz="select" onPress={() => onChange(o.value)} label={o.label} style={[s.segment, on && s.segmentOn]}>
              <Txt v="smallStrong" c={on ? 'text' : 'textMuted'} numberOfLines={1}>{o.label}</Txt>
            </Tap>
          </View>
        );
      })}
    </View>
  );
}

export function Chip({ label, on, onPress, role = 'checkbox' }: { label: string; on: boolean; onPress: () => void; role?: 'checkbox' | 'radio' }) {
  const s = useStyles(sheet);
  return (
    <Tap role={role} state={{ checked: on }} buzz="select" onPress={onPress} label={label} style={[s.chip, on && s.chipOn]}>
      <Txt v="smallStrong" c={on ? 'primary' : 'textMuted'}>{label}</Txt>
    </Tap>
  );
}

export function Chips<T extends string>({ options, value, onChange, scroll }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void; scroll?: boolean }) {
  const s = useStyles(sheet);
  const chips = options.map((o) => (
    <Chip key={o} label={o} on={value.includes(o)} onPress={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])} />
  ));
  return scroll
    ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow} keyboardShouldPersistTaps="handled">{chips}</ScrollView>
    : <View style={[s.chipRow, s.wrap]}>{chips}</View>;
}

const DAYS = [1, 2, 3, 4, 5, 6, 0];
const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Monday-first day picker, 0 = Sunday in the value. */
export function DayPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  const s = useStyles(sheet);
  return (
    <View style={s.days}>
      {DAYS.map((d) => {
        const on = value.includes(d);
        return (
          <View key={d} style={s.fill}>
            <Tap role="checkbox" state={{ checked: on }} label={DAY_NAMES[d]} buzz="select" style={[s.day, on && s.dayOn]}
              onPress={() => onChange(on ? value.filter((x) => x !== d) : [...value, d])}>
              <Txt v="figure" c={on ? 'onPrimary' : 'textMuted'}>{LETTERS[d]}</Txt>
            </Tap>
          </View>
        );
      })}
    </View>
  );
}

export function SearchField({ value, onChange, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean }) {
  const s = useStyles(sheet);
  const { c, dark } = useTheme();
  return (
    <View style={s.search}>
      <Icon name="search" size={20} color="textMuted" />
      <TextInput
        value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.textFaint} autoFocus={autoFocus}
        style={s.searchInput} returnKeyType="search" autoCorrect={false} accessibilityLabel={placeholder}
        keyboardAppearance={dark ? 'dark' : 'light'} maxFontSizeMultiplier={1.6}
      />
      {value ? <Tap onPress={() => onChange('')} label="Clear search" hitSlop={12}><Icon name="close" size={18} color="textMuted" /></Tap> : null}
    </View>
  );
}

const sheet = (c: Palette) => ({
  fill: { flex: 1 },
  field: { gap: space.xxs + 2 },
  input: {
    ...type.body, lineHeight: undefined, minHeight: 52, color: c.text, backgroundColor: c.sunken, borderRadius: radius.sm,
    borderWidth: 1, borderColor: c.line, paddingHorizontal: space.sm, paddingVertical: space.sm,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' as const },
  inputFocused: { borderColor: c.primary },
  inputError: { borderColor: c.danger },
  num: {
    minWidth: 0,
    fontFamily: font.figure, fontSize: 26, fontVariant: ['tabular-nums' as const], textAlign: 'center' as const,
    backgroundColor: c.sunken, borderRadius: radius.sm, borderWidth: 1, borderColor: 'transparent', minHeight: TOUCH, paddingVertical: 0, paddingHorizontal: space.xxs,
  },
  numFocused: { borderColor: c.primary },
  numRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, minHeight: 64 },
  numRowInput: { width: 92 },
  unit: { width: 36 },
  step: { width: 44, height: 44, borderRadius: radius.sm, borderWidth: 1, borderColor: c.lineStrong, alignItems: 'center' as const, justifyContent: 'center' as const },
  stepValue: { minWidth: 52 },
  track: { width: 46, height: 28, borderRadius: radius.full, backgroundColor: c.lineStrong, padding: 3 },
  trackOn: { backgroundColor: c.primaryFill },
  knob: { width: 22, height: 22, borderRadius: radius.full, backgroundColor: '#FFFFFF' },
  knobOn: { alignSelf: 'flex-end' as const },
  segmented: { flexDirection: 'row' as const, backgroundColor: c.sunken, borderRadius: radius.sm, padding: 3, borderWidth: 1, borderColor: c.line },
  segment: { minHeight: 40, alignItems: 'center' as const, justifyContent: 'center' as const, borderRadius: radius.sm - 2, paddingHorizontal: space.xxs },
  segmentOn: { backgroundColor: c.raised, borderWidth: 1, borderColor: c.lineStrong },
  chipRow: { flexDirection: 'row' as const, gap: space.xs },
  wrap: { flexWrap: 'wrap' as const },
  chip: { minHeight: 40, paddingHorizontal: space.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: c.line, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: c.surface },
  chipOn: { borderColor: c.primary, backgroundColor: c.primarySoft },
  days: { flexDirection: 'row' as const, gap: space.xxs + 2 },
  day: { height: 52, borderRadius: radius.sm, borderWidth: 1, borderColor: c.line, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: c.surface },
  dayOn: { backgroundColor: c.primaryFill, borderColor: c.primaryFill },
  search: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.xs, minHeight: TOUCH + 2, paddingHorizontal: space.sm, borderRadius: radius.sm, backgroundColor: c.sunken, borderWidth: 1, borderColor: c.line },
  searchInput: { ...type.body, lineHeight: undefined, flex: 1, color: c.text, paddingVertical: space.xs, outlineWidth: 0 },
});
