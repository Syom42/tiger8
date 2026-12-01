// Translation and portion hints only. Nutrition values come from a selected
// USDA record or a label; unknown preparations and weights stay editable.
const aliases: Record<string, string> = {
  'ביצה': 'egg whole', 'ביצים': 'egg whole', 'ביצה קשה': 'egg whole hard-boiled',
  'ביצים קשות': 'egg whole hard-boiled', 'hard boiled eggs': 'egg whole hard-boiled',
  'hard-boiled eggs': 'egg whole hard-boiled', 'אורז': 'rice', 'אורז לבן': 'rice white',
  'אורז מבושל': 'rice white cooked', 'אורז יבש': 'rice white raw',
  'חזה עוף': 'chicken breast', 'עוף': 'chicken', 'טופו': 'tofu',
  'לחם': 'bread', 'לחם מלא': 'whole wheat bread', 'שמן זית': 'olive oil',
  'תפוז': 'orange', 'תפוזים': 'orange', 'תפוז טרי': 'orange', orange: 'orange', oranges: 'orange',
  'חלב': 'milk', 'יוגורט': 'yogurt', 'בננה': 'banana', 'תפוח': 'apple',
  'טחינה': 'sesame tahini', 'חומוס': 'hummus', 'טונה': 'tuna',
  'עדשים': 'lentils', 'קוטג׳': 'cottage cheese', 'pita': 'pita bread', 'פיתה': 'pita bread',
  eggs: 'egg whole', egg: 'egg whole', 'large eggs': 'egg whole', 'large egg': 'egg whole',
  'olive oil': 'olive oil', bread: 'bread', 'whole wheat bread': 'whole wheat bread',
  'chicken breast': 'chicken breast', 'cooked rice': 'rice cooked', rice: 'rice', tofu: 'tofu',
};
export type PortionHint = { original: string; query: string; grams: string; hint: string; recognized: boolean };
export function foodSearchTerm(name: string) {
  const key = name.trim().toLowerCase();
  return Object.hasOwn(aliases, key) ? aliases[key] : name.trim();
}
const ingredientStarts = new Set([
  ...Object.keys(aliases).map(name => name.split(' ')[0]),
  'שתי', 'שני', 'שלוש', 'שלושה', 'כפית', 'כפיות', 'כף', 'כפות', 'פרוסת', 'פרוסות',
]);

export function splitMeal(text: string): PortionHint[] {
  const counts: Record<string, number> = { two: 2, one: 1, three: 3, a: 1, an: 1, שתי: 2, שני: 2, שלוש: 3, שלושה: 3 };
  return text.replace(/^\s*(?:אכלתי\s+|i (?:ate|had)\s+)/i, '').replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(^|[\s,;])ו([א-ת]+|\d+)/g, (run: string, before: string, word: string) =>
      ingredientStarts.has(word) || /^\d/.test(word) ? `${before},${word}` : run)
    .split(/\s*(?:[,;+\n]|\s+(?:and|with|עם)\s+)\s*/i)
    .map(s => s.trim().replace(/[.!?]+$/, '')).filter(Boolean).map(original => {
      let name = original.toLowerCase().trim(), grams = '', hint = '';
      name = name.replace(/^(\S+)(?=\s)/, word => Object.hasOwn(counts, word) ? String(counts[word]) : word);
      const weight = /(?:^|\s)(\d+(?:\.\d+)?)\s*(kg|grams?|g|ק["״]?ג|גרמים|גרם)(?=\s|$)/i.exec(name);
      if (weight) {
        grams = String(Number(weight[1]) * (/^(kg|ק)/i.test(weight[2]) ? 1000 : 1));
        name = name.replace(weight[0], ' ').trim();
      } else {
        const count = /^(\d+(?:\.\d+)?)\s+/.exec(name);
        if (count) name = name.slice(count[0].length);
        const serving = /^(פרוסות|פרוסת|slices? of|כפיות|כפית|teaspoons?(?: of)?|tsp|כפות|כף|tablespoons?(?: of)?|tbsp)\s+/i.exec(name);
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
      const recognized = Object.hasOwn(aliases, name);
      return { original, query: foodSearchTerm(name), grams, hint, recognized };
    });
}

export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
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
