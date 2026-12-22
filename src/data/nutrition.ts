import { getDatabase } from '../database/database';
import type { Macros, MealSlot } from '../core/nutrition';
import { addDaysToDateStr } from '../utils/dateUtils';

export interface Food extends Macros {
  id: number;
  name: string;
  portion: string;
  grams: number;
  is_custom: number;
}

export interface MealEntry extends Food {
  entryId: number;
  date: string;
  slot: MealSlot;
  servings: number;
  eaten: number;
}

export const listFoods = (): Food[] => getDatabase().getAllSync('SELECT * FROM Food ORDER BY name;');

export const addFood = (f: { name: string; portion: string; grams: number } & Macros): number => {
  const db = getDatabase();
  if (db.getFirstSync('SELECT id FROM Food WHERE name = ? COLLATE NOCASE;', [f.name.trim()])) {
    throw new Error(`${f.name.trim()} is already in your food list.`);
  }
  return db.runSync(
    'INSERT INTO Food (name, portion, grams, kcal, protein, carbs, fat, is_custom) VALUES (?, ?, ?, ?, ?, ?, ?, 1);',
    [f.name.trim(), f.portion.trim() || '1 serving', f.grams, f.kcal, f.protein, f.carbs, f.fat],
  ).lastInsertRowId;
};

export const mealsBetween = (from: string, to: string): MealEntry[] =>
  getDatabase().getAllSync(
    `SELECT m.id AS entryId, m.date, m.slot, m.servings, m.eaten, f.*
       FROM MealEntry m JOIN Food f ON f.id = m.food_id WHERE m.date BETWEEN ? AND ? ORDER BY m.date, m.id;`,
    [from, to],
  );

export const addMeal = (date: string, slot: MealSlot, foodId: number, servings: number) =>
  getDatabase().runSync('INSERT INTO MealEntry (date, slot, food_id, servings) VALUES (?, ?, ?, ?);', [date, slot, foodId, servings]);

export const updateMeal = (entryId: number, servings: number) =>
  getDatabase().runSync('UPDATE MealEntry SET servings = ? WHERE id = ?;', [servings, entryId]);

export const setMealEaten = (entryId: number, eaten: boolean) =>
  getDatabase().runSync('UPDATE MealEntry SET eaten = ? WHERE id = ?;', [eaten ? 1 : 0, entryId]);

export const removeMeal = (entryId: number) => getDatabase().runSync('DELETE FROM MealEntry WHERE id = ?;', [entryId]);

/** Copies one day's plan onto the following days, adding to nothing: days that already have meals are left alone. */
export const copyDay = (from: string, days: number): number => {
  const db = getDatabase();
  let copied = 0;
  db.withTransactionSync(() => {
    for (let i = 1; i <= days; i++) {
      const to = addDaysToDateStr(from, i);
      if (db.getFirstSync('SELECT id FROM MealEntry WHERE date = ?;', [to])) continue;
      db.runSync('INSERT INTO MealEntry (date, slot, food_id, servings) SELECT ?, slot, food_id, servings FROM MealEntry WHERE date = ? ORDER BY id;', [to, from]);
      copied++;
    }
  });
  return copied;
};
