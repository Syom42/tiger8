import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { foodReference, type FoodReference, type HouseholdPortion } from '../../shared/food.js';
import { env } from '../config/env.js';

const searchResult = z.object({ foods: z.array(z.object({
  fdcId: z.number(), description: z.string(),
  foodNutrients: z.array(z.object({
    nutrientId: z.number().optional(), unitName: z.string().optional(), value: z.number().nullable().optional(),
  })).optional(),
})) });

export function normalizeFoods(payload: unknown): FoodReference[] {
  const { foods } = searchResult.parse(payload);
  return foods.flatMap(food => {
    const value = (id: number, unit: string) => food.foodNutrients?.find(n => n.nutrientId === id && n.unitName?.toLowerCase() === unit && n.value != null)?.value;
    const item = foodReference.safeParse({
      fdcId: food.fdcId, name: food.description,
      kcal100: value(1008, 'kcal') ?? value(2048, 'kcal') ?? value(2047, 'kcal'),
      protein100: value(1003, 'g'),
      ...Object.fromEntries(([['carb100', 1005], ['fat100', 1004], ['fiber100', 1079]] as const).flatMap(([field, id]) => {
        const n = value(id, 'g');
        return n != null && n >= 0 && n <= 100 ? [[field, n]] : [];
      })),
    });
    return item.success ? [item.data] : [];
  }).slice(0, 8);
}

const cache = new Map<string, { until: number; foods: FoodReference[] }>();

async function fetchUsda<T>(url: URL, parse: (data: unknown) => T, search?: { query: string; dataType: string[]; pageSize: number }) {
  const key = env().USDA_FDC_API_KEY;
  if (!key) throw new HTTPException(503, { message: 'food search not configured' });
  try {
    const response = await fetch(url, { headers: { 'X-Api-Key': key, ...(search && { 'Content-Type': 'application/json' }) },
      ...(search && { method: 'POST', body: JSON.stringify(search) }), signal: AbortSignal.timeout(8000) });
    if (response.status === 429) throw new HTTPException(429, { message: 'food search rate limited' });
    if (!response.ok) throw new HTTPException(503, { message: 'food search unavailable' });
    return parse(await response.json());
  } catch (error) {
    if (error instanceof HTTPException) throw error;
    throw new HTTPException(503, { message: 'food search unavailable' });
  }

}

export async function searchFoods(term: string) {
  const query = term.trim().toLowerCase().replace(/\s+/g, ' ');
  const hit = cache.get(query);
  if (hit && hit.until > Date.now()) return hit.foods;
  const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
  const foods = await fetchUsda(url, normalizeFoods, { query, dataType: ['SR Legacy', 'Foundation', 'Survey (FNDDS)'], pageSize: 16 });
  if (cache.size >= 200) cache.delete(cache.keys().next().value!);
  cache.set(query, { until: Date.now() + 30 * 60_000, foods });
  return foods;
}

const portionData = z.object({ foodPortions: z.array(z.object({
  amount: z.coerce.number().nullish(), gramWeight: z.coerce.number().nullish(),
  modifier: z.string().nullish(), portionDescription: z.string().nullish(),
  measureUnit: z.object({ name: z.string().nullish() }).nullish(),
})).optional() });

export function normalizePortions(data: unknown): HouseholdPortion[] {
  const { foodPortions = [] } = portionData.parse(data);
  return foodPortions.flatMap(p => {
    if (!p.gramWeight || p.gramWeight <= 0 || p.gramWeight > 5000) return [];
    const unit = p.measureUnit?.name;
    const measure = [unit && !['undetermined', 'undimensioned'].includes(unit) ? unit : '', p.modifier].filter(Boolean).join(', ');
    const label = p.portionDescription?.trim() || (p.amount && p.amount > 0 && measure ? `${p.amount} ${measure}` : '');
    return label ? [{ label, grams: p.gramWeight }] : [];
  }).slice(0, 12);
}

export function listPortions(id: string) {
  return fetchUsda(new URL(`https://api.nal.usda.gov/fdc/v1/food/${id}`), normalizePortions);
}
