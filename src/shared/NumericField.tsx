import React, { useCallback, useState } from 'react';
import { StyleProp, StyleSheet, TextInput, TextStyle } from 'react-native';
import { Colors, Rounded, Spacing, TabularNums, Typography } from '../constants/theme';

interface NumericFieldProps {
  /** The committed value. Rendered whenever the field is not being edited. */
  value: number;
  onCommit: (value: number) => void;
  /** Whole numbers only (reps), versus fractional loads (weight). */
  decimal?: boolean;
  /** Ghosted figure from the user's last session, shown while the field is empty. */
  placeholder?: string;
  style?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  editable?: boolean;
}

/**
 * A number field that lets you actually type a number.
 *
 * The set rows previously drove a TextInput straight from the parsed model
 * value: `value={set.weight.toString()}` with `parseFloat(txt) || 0` on every
 * keystroke. That makes two very common inputs impossible. Typing "0." parses
 * to 0, re-renders as "0" and swallows the decimal point, so 2.5 kg -- the most
 * common increment in any gym -- could not be entered at all. Clearing the field
 * to retype it parses "" to 0 and immediately refills it, so correcting 100 to 5
 * left you with "05".
 *
 * The fix is to keep the user's raw text while they are editing it and to parse
 * only for the model, never back into the field. The displayed text is
 * re-derived from the model on blur, which is the one moment the two can
 * safely disagree.
 */
export function NumericField({
  value,
  onCommit,
  decimal = false,
  placeholder,
  style,
  accessibilityLabel,
  editable = true,
}: NumericFieldProps) {
  // Null means "not being edited": the model value is shown.
  const [text, setText] = useState<string | null>(null);

  // While editing, the user's own text wins. Otherwise the model does, so a
  // value seeded from history or changed elsewhere still shows up.
  const displayed = text !== null ? text : value ? String(value) : '';

  const handleChange = useCallback(
    (raw: string) => {
      // Strip anything that cannot appear in a weight. A comma is accepted as a
      // decimal separator because several keyboard locales offer only that key.
      let cleaned = raw.replace(/,/g, '.').replace(decimal ? /[^0-9.]/g : /[^0-9]/g, '');

      if (decimal) {
        // Keep only the first separator, so "1.2.3" cannot be typed.
        const first = cleaned.indexOf('.');
        if (first !== -1) {
          cleaned = cleaned.slice(0, first + 1) + cleaned.slice(first + 1).replace(/\./g, '');
        }
      }

      setText(cleaned);

      // An empty or partial entry ("", ".", "2.") is worth zero to the model but
      // must be left alone on screen so it can be finished.
      const parsed = decimal ? parseFloat(cleaned) : parseInt(cleaned, 10);
      onCommit(Number.isFinite(parsed) ? parsed : 0);
    },
    [decimal, onCommit],
  );

  return (
    <TextInput
      style={[styles.input, style]}
      value={displayed}
      onChangeText={handleChange}
      onFocus={() => setText(value ? String(value) : '')}
      // Hand control back to the model on blur, normalising "2." to "2".
      onBlur={() => setText(null)}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      placeholder={placeholder ?? '0'}
      placeholderTextColor={Colors.textTertiary}
      selectTextOnFocus
      editable={editable}
      accessibilityLabel={accessibilityLabel}
      keyboardAppearance="dark"
    />
  );
}

const styles = StyleSheet.create({
  input: {
    ...Typography.bodyLg,
    ...TabularNums,
    color: Colors.text,
    textAlign: 'center',
    paddingVertical: Spacing.xs,
    borderRadius: Rounded.sm,
  },
});
