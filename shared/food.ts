import { z } from 'zod';

export const mealDate = z.string().date();
export const foodReference = z.object({
  name: z.string().trim().min(1).max(300),
  fdcId: z.number().int().positive().nullable(),
  israelCode: z.number().int().positive().optional(),
  kcal100: z.number().finite().min(0).max(1000),
  protein100: z.number().finite().min(0).max(100),
  carb100: z.number().finite().min(0).max(100).optional(),
  fat100: z.number().finite().min(0).max(100).optional(),
  fiber100: z.number().finite().min(0).max(100).optional(),
});
export const mealItem = foodReference.extend({
  grams: z.number().finite().positive().max(5000),
  displayName: z.string().trim().min(1).max(300).optional(),
});
export const mealInput = z.object({
  date: mealDate,
  name: z.string().trim().min(1).max(120),
  items: z.array(mealItem).min(1).max(20),
});
export type FoodReference = z.infer<typeof foodReference>;
export type MealItem = z.infer<typeof mealItem>;
export type MealInput = z.infer<typeof mealInput>;
export type HouseholdPortion = { label: string; grams: number };
export type IsraelPortion = HouseholdPortion & { unit: number };
export type IsraelFood = FoodReference & { israelCode: number; sourceName: string; portions: IsraelPortion[] };
export type Meal = MealInput & { id: string };

export function portionNutrient(items: MealItem[], field: 'carb100' | 'fat100' | 'fiber100') {
  let sum = 0;
  for (const item of items) {
    const amount = item[field];
    if (amount === undefined) return null;
    sum += amount * item.grams / 100;
  }
  return sum;
}

export function nutritionTotal(items: MealItem[]) {
  return items.reduce((sum, item) => ({
    kcal: sum.kcal + item.kcal100 * item.grams / 100,
    protein: sum.protein + item.protein100 * item.grams / 100,
  }), { kcal: 0, protein: 0 });
}
