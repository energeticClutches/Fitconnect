export const LBS_PER_KG = 2.20462;
export const KG_PER_LB = 0.453592;

/**
 * Converts a database weight (which is always in kg) to the user's preferred display unit.
 * Rounds the result to 1 decimal place.
 */
export const toDisplayWeight = (weightKg: number | string | undefined | null, unit: string = 'kgs'): number => {
  if (weightKg === undefined || weightKg === null || weightKg === '') return 0;
  
  const kg = typeof weightKg === 'string' ? parseFloat(weightKg) : weightKg;
  if (isNaN(kg)) return 0;

  if (unit === 'lbs') {
    const lbs = kg * LBS_PER_KG;
    return Math.round(lbs * 10) / 10;
  }
  
  // If unit is kgs, just round to 1 decimal place for consistency
  return Math.round(kg * 10) / 10;
};

/**
 * Converts a user's inputted weight back to kg before saving to the database.
 */
export const toDatabaseWeight = (weightInput: number | string | undefined | null, unit: string = 'kgs'): number => {
  if (weightInput === undefined || weightInput === null || weightInput === '') return 0;
  
  const input = typeof weightInput === 'string' ? parseFloat(weightInput) : weightInput;
  if (isNaN(input)) return 0;

  if (unit === 'lbs') {
    return input * KG_PER_LB;
  }
  
  return input;
};
