import type { FoodReference, HouseholdPortion, IsraelFood, Meal, MealInput } from '../../../shared/food';
import { plateResult } from '../../../shared/plate';
import { foodTranslation } from '../../../shared/foodTranslation';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/food/${path}`, { credentials: 'same-origin', ...init });
  if (!response.ok) {
    const message = path === 'plate' && response.status !== 401 ? (
      response.status === 429 ? 'בוצעו מספר צילומים ברצף. אפשר לנסות שוב מאוחר יותר או לתאר את הארוחה במילים.'
        : response.status === 400 || response.status === 413 ? 'לא ניתן לקרוא את התמונה. נסה צילום אחר.'
        : 'זיהוי התמונה לא זמין כרגע. אפשר לנסות שוב או להמשיך בתיאור במילים.'
    ) : response.status === 429 ? 'החיפוש עמוס כרגע. אפשר לנסות שוב בעוד רגע.'
      : response.status === 401 ? 'יש להתחבר מחדש כדי להשתמש ביומן.'
      : path === 'israel' ? 'המאגר הישראלי לא זמין כרגע. אפשר לנסות שוב או להזין ערכים מהאריזה.'
      : path === 'translate' ? 'לא הצלחנו לתרגם את התיאור. אפשר לנסות שם קצר יותר או להזין מהאריזה.'
      : path === 'search' ? 'לא הצלחנו לטעון את הערכים התזונתיים כרגע. אפשר לנסות שוב בלי להקליד מחדש.'
      : path.startsWith('portions/') ? 'מידות המנה לא זמינות כרגע. אפשר להזין גרמים.'
      : 'לא ניתן היה לעדכן או לטעון את היומן. בדוק את החיבור ונסה שוב.';
    throw new Error(message);
  }
  return response.json();
}
function json(method: string, body: unknown) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}
export const lookupFoods = (queries: string[]) => request<{ query: string; foods: FoodReference[] }[]>('search', json('POST', { queries }));
export async function translateIngredient(text: string) {
  const parsed = foodTranslation.safeParse(await request<unknown>('translate', json('POST', { text })));
  if (!parsed.success) throw new Error('התרגום לא היה ברור. אפשר לשנות את התיאור ולנסות שוב.');
  return parsed.data.foods;
}
export const lookupPortions = (id: number, signal: AbortSignal) => request<HouseholdPortion[]>(`portions/${id}`, { signal });
export const loadIsraelFoods = (signal:AbortSignal) => request<IsraelFood[]>('israel',{signal});
export async function lookupPlate(image: string, signal: AbortSignal) {
  const result = plateResult.safeParse(await request<unknown>('plate', { ...json('POST', { image }), signal }));
  if (!result.success) throw new Error('לא הצלחנו לזהות את האוכל בתמונה. אפשר לנסות תמונה אחרת או לכתוב מה אכלתם.');
  return result.data;
}
export const loadMeals = (date: string, signal: AbortSignal) => request<Meal[]>(`meals?date=${encodeURIComponent(date)}`, { signal });
export const saveMeal = (id: string, input: MealInput) => request<Meal>(`meals/${id}`, json('PUT', input));
export const removeMeal = (id: string) => request<{ ok: boolean }>(`meals/${id}`, { method: 'DELETE' });
