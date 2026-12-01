import type { FoodReference, HouseholdPortion, Meal, MealInput } from '../../../shared/food';
import { plateResult } from '../../../shared/plate';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/food/${path}`, { credentials: 'same-origin', ...init });
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    const message = path === 'plate' && response.status !== 401 ? (
      response.status === 429 ? 'בוצעו מספר צילומים ברצף. אפשר לנסות שוב מאוחר יותר או לתאר את הארוחה במילים.'
        : response.status === 400 || response.status === 413 ? 'לא ניתן לקרוא את התמונה. נסה צילום אחר.'
        : 'זיהוי התמונה לא זמין כרגע. אפשר לנסות שוב או להמשיך בתיאור במילים.'
    ) : detail?.error === 'food search not configured' ? 'חיפוש USDA לא הוגדר. אפשר להזין ערכים מהתווית.'
      : response.status === 429 ? 'הגעת למגבלת החיפוש. נסה שוב מאוחר יותר או הוסף ערכים מהתווית.'
      : response.status === 401 ? 'יש להתחבר מחדש כדי להשתמש ביומן.'
      : path === 'search' || path.startsWith('portions/') ? 'חיפוש USDA לא זמין כרגע. אפשר לנסות שוב או להזין את הנתונים ידנית.'
      : 'לא ניתן היה לעדכן או לטעון את היומן. בדוק את החיבור ונסה שוב.';
    throw new Error(message);
  }
  return response.json();
}
function json(method: string, body: unknown) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}
export const lookupFoods = (queries: string[]) => request<{ query: string; foods: FoodReference[] }[]>('search', json('POST', { queries }));
export const lookupPortions = (id: number, signal: AbortSignal) => request<HouseholdPortion[]>(`portions/${id}`, { signal });
export async function lookupPlate(image: string, signal: AbortSignal) {
  return plateResult.parse(await request<unknown>('plate', { ...json('POST', { image }), signal }));
}
export const loadMeals = (date: string, signal: AbortSignal) => request<Meal[]>(`meals?date=${encodeURIComponent(date)}`, { signal });
export const saveMeal = (id: string, input: MealInput) => request<Meal>(`meals/${id}`, json('PUT', input));
export const removeMeal = (id: string) => request<{ ok: boolean }>(`meals/${id}`, { method: 'DELETE' });
