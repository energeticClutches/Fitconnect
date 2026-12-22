/**
 * Daily energy and protein targets for the meal planner.
 *
 * Mifflin-St Jeor for resting energy. The app does not ask for sex, so without an
 * answer the midpoint of the two published constants is used and the screen says it
 * is an estimate. No target here is ever set below maintenance: none of the training
 * goals asks for a deficit, and people as young as 16 use the app.
 */
import type { TrainingGoal } from './programPlan';

export type Sex = 'male' | 'female' | null;
export type MealSlot = 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner';
export const MEAL_SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface NutritionInput {
  age: number;
  weightKg: number;
  heightCm: number;
  trainingDays: number;
  goal: TrainingGoal | null;
  sex: Sex;
}

const activityFactor = (days: number) => (days <= 1 ? 1.3 : days <= 3 ? 1.45 : days <= 5 ? 1.55 : 1.65);

export const nutritionTargets = (i: NutritionInput): Macros => {
  const constant = i.sex === 'male' ? 5 : i.sex === 'female' ? -161 : -78;
  const resting = 10 * i.weightKg + 6.25 * i.heightCm - 5 * i.age + constant;
  const maintenance = resting * activityFactor(i.trainingDays);
  const kcal = Math.round((maintenance + (i.goal === 'Muscle Gain' ? 250 : 0)) / 10) * 10;
  const protein = Math.round(i.weightKg * (i.goal === 'General Fitness' || !i.goal ? 1.4 : 1.8));
  const fat = Math.round((kcal * 0.27) / 9);
  return { kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) };
};

export const sumMacros = (rows: (Macros & { servings: number })[]): Macros =>
  rows.reduce(
    (t, r) => ({
      kcal: t.kcal + r.kcal * r.servings,
      protein: t.protein + r.protein * r.servings,
      carbs: t.carbs + r.carbs * r.servings,
      fat: t.fat + r.fat * r.servings,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );

export interface ShoppingItem {
  name: string;
  portion: string;
  servings: number;
  grams: number;
}

/** One line per food across the given meals. */
export const shoppingList = (rows: { name: string; portion: string; grams: number; servings: number }[]): ShoppingItem[] => {
  const items = new Map<string, ShoppingItem>();
  for (const r of rows) {
    const item = items.get(r.name) ?? { name: r.name, portion: r.portion, servings: 0, grams: 0 };
    item.servings += r.servings;
    item.grams += r.grams * r.servings;
    items.set(r.name, item);
  }
  return [...items.values()].sort((a, b) => a.name.localeCompare(b.name));
};
