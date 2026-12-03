import aliasData from './data/aliases.json';
import { preparationLabels } from './foodChoices';
const aliases: Record<string, string> = aliasData;
export type PortionHint = { original: string; query: string; grams: string; hint: string; recognized: boolean; displayName?: string };
const normalized = (name: string) => name.normalize('NFKC').replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g, '')
  .replace(/([א-ת])['’]/g, '$1׳').trim().toLowerCase().replace(/\s+/g, ' ');
export function foodSearchTerm(name: string) {
  const key = normalized(name);
  return Object.hasOwn(aliases, key) ? aliases[key] : preparationLabels.get(key) ?? key;
}
const ingredientStarts = new Set([
  ...Object.keys(aliases).map(name => name.split(' ')[0]),
  ...Array.from(preparationLabels.keys(), name => name.split(' ')[0]),
  'שתי', 'שני', 'שלוש', 'שלושה', 'כפית', 'כפיות', 'כף', 'כפות', 'פרוסת', 'פרוסות',
]);
const englishQueries = new Set(Object.values(aliases).map(normalized));
const completionNames = [...new Set([...preparationLabels.keys(), ...Object.keys(aliases)])]
  .filter(name => !/basmati|בסמטי/i.test(name))
  .sort((a, b) => a.length - b.length);

export function foodCompletions(text: string) {
  const words = [...text.matchAll(/[\p{L}\p{M}׳’']+/gu)];
  if (!words.length || words[words.length - 1].index! + words[words.length - 1][0].length !== text.length) return [];
  for (const word of words.slice(-6)) {
    let start = word.index!;
    let fragment = normalized(text.slice(start));
    if (fragment.startsWith('ו') && !completionNames.some(n => n.startsWith(fragment))) {
      start++; fragment = normalized(text.slice(start));
    }
    if (fragment.length < 2) continue;
    const matches = completionNames.filter(name => name !== fragment && name.startsWith(fragment));
    if (matches.length) return matches.slice(0, 5).map(label => ({ label, value:text.slice(0, start) + label }));
    if (completionNames.includes(fragment)) return [];
  }
  return [];
}

export function splitMeal(text: string): PortionHint[] {
  const counts: Record<string, number> = { two: 2, one: 1, three: 3, a: 1, an: 1, שתי: 2, שני: 2, שלוש: 3, שלושה: 3 };
  return normalized(text.replace(/\n/g, ',')).replace(/^(?:(?:היום|אתמול|בבוקר|בצהריים|בערב|לארוחת (?:ה?בוקר|ה?צהריים|ה?ערב))[\s,:]+)*(?:אכלתי|שתיתי|i (?:ate|had))\s+/, '')
    .replace(/^\s*(?:לארוחת (?:ה?בוקר|ה?צהריים|ה?ערב))[\s,:]+/, '')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(^|[\s,;])ו([א-ת]+|\d+)/g, (run: string, before: string, word: string) =>
      ingredientStarts.has(word) || /^\d/.test(word) ? `${before},${word}` : run)
    .split(/\s*(?:[,;+\n]|\s+(?:and|with|עם)\s+)\s*/i)
    .map(s => s.trim().replace(/[.!?]+$/, '')).filter(Boolean).map(original => {
      let name = original.toLowerCase().trim(), grams = '', hint = '';
      name = name.replace(/^(\S+)(?=\s)/, word => Object.hasOwn(counts, word) ? String(counts[word]) : word);
      const weight = /(?:^|[\s(])(\d+(?:\.\d+)?)\s*(kg|grams?|g|ק["״]?ג|גרמים|גרם|גר׳)(?=\s|\)|$)\)?/i.exec(name);
      if (weight) {
        grams = String(Number(weight[1]) * (/^(kg|ק)/i.test(weight[2]) ? 1000 : 1));
        name = name.replace(weight[0], ' ').trim().replace(/^של\s+/, '');
      } else {
        const count = /^(\d+(?:\.\d+)?)\s*(?=[a-zא-ת])/.exec(name);
        if (count) name = name.slice(count[0].length);
        const serving = /^(פרוסות|פרוסת|slices? of|כפיות|כפית|teaspoons?(?: of)?|tsp|כפות|כף|tablespoons?(?: of)?|tbsp|כוסות|כוס|cups?(?: of)?|גביעי|גביע)\s+/i.exec(name);
        if (serving) name = name.slice(serving[0].length);
        const unit = serving?.[1] ?? '';
        const perUnit = /^(?:ביצה|ביצים|(?:large |hard[- ]boiled )?eggs?)(?: קשה| קשות)?$/.test(name) && !unit ? 50
          : /^(?:פרוס|slice)/.test(unit) && /לחם|bread/.test(name) ? 28
          : /שמן זית|olive oil/.test(name) && unit ? (/כפית|כפיות|teaspoon|tsp/.test(unit) ? 4.5 : /כף|כפות|tablespoon|tbsp/.test(unit) ? 13.5 : 0) : 0;
        if (perUnit && (count || serving || /^(egg|ביצה)( קשה)?$/.test(name))) {
          grams = String(Number(((count ? Number(count[1]) : 1) * perUnit).toFixed(2)));
          hint = `הנחת מנה: ${perUnit} גרם ליחידה. אפשר לתקן לפי המשקל בפועל.`;
        }
      }
      const recognized = Object.hasOwn(aliases, name) || preparationLabels.has(name) || englishQueries.has(name);
      return { original, query: foodSearchTerm(name), grams, hint, recognized, displayName: name || original };
    });
}

export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function resolveFoodTranslation(source: string, candidate: string | null) {
  const [first, ...others] = splitMeal(source);
  const parsed = others.length ? undefined : first;
  return {
    original: source, displayName: parsed?.displayName || source, grams: parsed?.grams ?? '', hint: parsed?.hint ?? '',
    query: parsed?.recognized ? parsed.query : candidate,
    needsReview: !parsed?.recognized && candidate !== null,
  };
}

// Only preselect an unambiguous preparation. The first USDA hit for "rice"
// may be a noodle or a dry product, not the cooked rice on someone's plate.
export function suggestedFood<T extends { name: string }>(query: string, matches: T[]) {
  const normalized = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const exact: Record<string, string> = {
    'egg whole hard-boiled': 'Egg, whole, cooked, hard-boiled',
    'olive oil': 'Oil, olive, salad or cooking',
    orange: 'Orange, raw',
  };
  const key = query.trim().toLowerCase();
  const expected = Object.hasOwn(exact, key) ? exact[key] : undefined;
  return expected ? matches.find(m => normalized(m.name) === normalized(expected)) ?? null : null;
}
