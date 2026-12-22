import React from 'react';
import { NumRow, Section, Segmented } from '../design';
import { cmToFeetInches, feetInchesToCm } from '../core/heightConversion';
import { toDatabaseWeight, toDisplayWeight } from '../utils/unitConversion';
import { unitLabel } from '../utils/format';

/** Metric throughout; the form converts for display. */
export interface BodyValues {
  unit: string;
  age: number;
  heightCm: number;
  weightKg: number;
}

export const bodyError = (b: BodyValues): string | null => {
  if (b.age < 16 || b.age > 100) return 'Enter an age between 16 and 100.';
  if (b.heightCm < 120 || b.heightCm > 230) return 'Check the height: it should be between 120 and 230 cm (3 ft 11 in and 7 ft 7 in).';
  if (b.weightKg < 30 || b.weightKg > 300) return 'Check the weight: it should be between 30 and 300 kg (66 and 661 lb).';
  return null;
};

export function BodyForm({ value, onChange }: { value: BodyValues; onChange: (v: BodyValues) => void }) {
  const pounds = value.unit === 'lbs';
  const ft = cmToFeetInches(value.heightCm);
  return (
    <>
      <Segmented label="Units" value={value.unit} onChange={(unit) => onChange({ ...value, unit })}
        options={[{ value: 'kgs', label: 'Kilograms, cm' }, { value: 'lbs', label: 'Pounds, feet' }]} />
      <Section note="Used for your calorie estimate and step distance. It stays on this phone.">
        <NumRow label="Age" unit="years" value={value.age} onCommit={(age) => onChange({ ...value, age })} />
        {pounds ? <NumRow label="Height, feet" unit="ft" value={ft.feet} onCommit={(f) => onChange({ ...value, heightCm: feetInchesToCm(f, ft.inches) })} /> : null}
        {pounds
          ? <NumRow label="Height, inches" unit="in" value={ft.inches} onCommit={(i) => onChange({ ...value, heightCm: feetInchesToCm(ft.feet, i) })} />
          : <NumRow label="Height" unit="cm" value={value.heightCm} onCommit={(heightCm) => onChange({ ...value, heightCm })} />}
        <NumRow label="Weight" unit={unitLabel(value.unit)} decimal value={value.weightKg ? toDisplayWeight(value.weightKg, value.unit) : 0}
          onCommit={(w) => onChange({ ...value, weightKg: toDatabaseWeight(w, value.unit) })} />
      </Section>
    </>
  );
}
