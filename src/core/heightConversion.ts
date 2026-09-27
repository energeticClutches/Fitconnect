/**
 * Splits a stored centimetre height into whole feet and inches for the imperial
 * inputs.
 *
 * Rounding to the nearest inch has to carry: 182.8 cm is 71.97 inches, and
 * rounding the remainder independently yields "5 ft 12 in" rather than 6 ft.
 */
export const cmToFeetInches = (cm: number): { feet: number; inches: number } => {
  if (!(cm > 0) || !Number.isFinite(cm)) return { feet: 0, inches: 0 };

  const totalInches = Math.round(cm / 2.54);
  return {
    feet: Math.floor(totalInches / 12),
    inches: totalInches % 12,
  };
};

/** Combines imperial inputs back into centimetres for storage. */
export const feetInchesToCm = (feet: number, inches: number): number =>
  feet * 30.48 + inches * 2.54;
