import test from 'node:test';
import assert from 'node:assert/strict';
import { DARK, LIGHT } from '../src/design/tokens.ts';
import type { ColorName } from '../src/design/tokens.ts';

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const TEXT: [ColorName, ColorName[]][] = [
  ['text', ['bg', 'surface', 'raised', 'sunken', 'primarySoft', 'targetSoft', 'successSoft', 'dangerSoft']],
  ['textMuted', ['bg', 'surface', 'raised', 'sunken', 'primarySoft', 'targetSoft', 'successSoft', 'dangerSoft']],
  ['textFaint', ['bg', 'surface', 'raised', 'sunken']],
  ['primary', ['bg', 'surface', 'raised', 'primarySoft']],
  ['targetText', ['bg', 'surface', 'raised', 'targetSoft']],
  ['success', ['bg', 'surface', 'raised', 'successSoft']],
  ['warning', ['bg', 'surface', 'raised']],
  ['danger', ['bg', 'surface', 'raised', 'dangerSoft']],
  ['onPrimary', ['primaryFill']],
  ['onTarget', ['target']],
  ['onSuccess', ['successFill']],
  ['onDanger', ['dangerFill']],
];

for (const [name, palette] of [['dark', DARK], ['light', LIGHT]] as const) {
  test(`${name}: all text meets AA (4.5:1) on every surface it is used on`, () => {
    for (const [fg, backs] of TEXT) for (const bg of backs) {
      const r = ratio(palette[fg], palette[bg]);
      assert.ok(r >= 4.5, `${fg} on ${bg} is ${r.toFixed(2)}`);
    }
  });
  test(`${name}: heat levels step evenly away from the background`, () => {
    const steps = palette.heat.slice(1).map((h) => ratio(h, palette.surface));
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i] > steps[i - 1] * 1.2);
  });
}
