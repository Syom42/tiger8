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
  'אבוקדו': 'avocado', 'שיבולת שועל': 'oats', 'שיבולת שועל מבושלת': 'oatmeal cooked',
  'גבינה לבנה': 'white cheese', 'גבינת קוטג׳': 'cottage cheese', 'גבינת קוטג': 'cottage cheese',
  'יוגורט יווני': 'greek yogurt', 'מלפפון': 'cucumber', 'עגבניה': 'tomato', 'עגבנייה': 'tomato',
  'אורז לבן מבושל': 'white rice cooked', 'ביצים מבושלות': 'egg whole boiled', 'ביצה מבושלת': 'egg whole boiled',
  'עדשים': 'lentils', 'קוטג׳': 'cottage cheese', 'pita': 'pita bread', 'פיתה': 'pita bread',
  eggs: 'egg whole', egg: 'egg whole', 'large eggs': 'egg whole', 'large egg': 'egg whole',
  'olive oil': 'olive oil', bread: 'bread', 'whole wheat bread': 'whole wheat bread',
  'chicken breast': 'chicken breast', 'cooked rice': 'rice cooked', rice: 'rice', tofu: 'tofu',

  // Grains and breads. Ptitim is pearl pasta, not a synonym for ordinary couscous.
  'בורגול': 'bulgur', 'בורגול מבושל': 'bulgur cooked', 'בורגול יבש': 'bulgur dry',
  'קינואה': 'quinoa', 'קינואה מבושלת': 'quinoa cooked', 'קינואה יבשה': 'quinoa uncooked',
  'פתיתים': 'Israeli couscous', 'פתיתים מבושלים': 'Israeli couscous cooked',
  'קוסקוס': 'couscous', 'קוסקוס מבושל': 'couscous cooked', 'קוסקוס יבש': 'couscous dry',
  'כוסמת': 'buckwheat groats', 'כוסמת מבושלת': 'buckwheat groats cooked',
  'גריסי פנינה': 'barley pearled', 'אורז מלא': 'brown rice', 'אורז מלא מבושל': 'brown rice cooked',
  'אורז בסמטי': 'basmati rice', 'פסטה': 'pasta', 'פסטה מבושלת': 'pasta cooked',
  'פסטה יבשה': 'pasta dry', 'פסטה מלאה': 'whole wheat pasta', 'ספגטי': 'spaghetti',
  'פיתה מלאה': 'whole wheat pita', 'פיתה מחיטה מלאה': 'whole wheat pita',
  'פיתות': 'pita bread', 'לחם שיפון': 'rye bread', 'לחם מחמצת': 'sourdough bread',
  'חלה': 'challah bread', 'מצה': 'matzo', 'מצות': 'matzo', 'פריכיות אורז': 'rice cakes',

  // Pulses and spreads: the bean, the prepared spread and its ingredients differ.
  'גרגירי חומוס': 'chickpeas', 'גרגרי חומוס': 'chickpeas', 'חומוס מבושל': 'chickpeas cooked',
  'גרגירי חומוס מבושלים': 'chickpeas cooked', 'גרגירי חומוס יבשים': 'chickpeas dry',
  'ממרח חומוס': 'hummus prepared', 'טחינה גולמית': 'sesame tahini', 'טחינה מוכנה': 'tahini sauce',
  'פול': 'fava beans', 'פול מבושל': 'fava beans cooked', 'אפונה': 'green peas',
  'אפונה ירוקה': 'green peas', 'שעועית ירוקה': 'green beans', 'שעועית לבנה': 'white beans',
  'שעועית שחורה': 'black beans', 'עדשים מבושלות': 'lentils cooked', 'עדשים יבשות': 'lentils dry',
  'עדשים כתומות': 'red lentils', 'עדשים ירוקות': 'green lentils', 'אדממה': 'edamame',

  // Protein foods, common preparations, dairy and alternatives.
  'חביתה': 'omelet', 'ביצה מקושקשת': 'scrambled egg', 'ביצים מקושקשות': 'scrambled eggs',
  'ביצת עין': 'fried egg', 'חלבון ביצה': 'egg white', 'חלבוני ביצה': 'egg whites',
  'חלמון': 'egg yolk', 'חזה עוף בגריל': 'chicken breast grilled', 'שוק עוף': 'chicken drumstick',
  'פרגית': 'boneless chicken thigh', 'פרגיות': 'boneless chicken thighs', 'חזה הודו': 'turkey breast',
  'בשר בקר': 'beef', 'בקר טחון': 'ground beef', 'סלמון': 'salmon', 'סלמון מעושן': 'smoked salmon',
  'אמנון': 'tilapia', 'דג אמנון': 'tilapia', 'דג מושט': 'tilapia', 'סרדינים': 'sardines',
  'טרוטה': 'trout', 'פורל': 'trout', 'פורל אפוי': 'trout baked', 'קולרבי': 'kohlrabi', 'כרוב הקלח': 'kohlrabi',
  'טונה במים': 'tuna canned water', 'טונה בשמן': 'tuna canned oil', 'גבינת פטה': 'feta cheese',
  'מוצרלה': 'mozzarella cheese', 'גבינת מוצרלה': 'mozzarella cheese', 'ריקוטה': 'ricotta cheese',
  'לבנה': 'labneh', 'לאבנה': 'labneh', 'חלב סויה': 'soy milk', 'משקה סויה': 'soy milk',
  'חלב שיבולת שועל': 'oat milk', 'משקה שקדים': 'almond milk', 'אבקת חלבון מי גבינה': 'whey protein powder',

  // Produce, nuts and seeds, including frequent inflections in meal descriptions.
  'מלפפונים': 'cucumber', 'עגבניות': 'tomato', 'עגבניות שרי': 'cherry tomatoes',
  'גזר': 'carrot', 'גזרים': 'carrot', 'קישוא': 'zucchini', 'קישואים': 'zucchini',
  'ברוקולי': 'broccoli', 'כרובית': 'cauliflower', 'כרוב': 'cabbage', 'כרוב אדום': 'red cabbage',
  'בטטה': 'sweet potato', 'בטטות': 'sweet potato', 'תפוח אדמה': 'potato', 'תפוחי אדמה': 'potatoes',
  'חציל': 'eggplant', 'חצילים': 'eggplant', 'פלפל אדום': 'red bell pepper', 'גמבה': 'red bell pepper',
  'תרד': 'spinach', 'חסה': 'lettuce', 'פטריות': 'mushrooms', 'בצל': 'onion',
  'תפוחים': 'apples', 'בננות': 'bananas', 'אגס': 'pear', 'ענבים': 'grapes',
  'תותים': 'strawberries', 'אוכמניות': 'blueberries', 'מנגו': 'mango', 'אבטיח': 'watermelon',
  'תמר': 'date fruit', 'תמרים': 'dates fruit', 'תמר מג׳הול': 'medjool date',
  'שקדים': 'almonds', 'אגוזי מלך': 'walnuts', 'אגוזי קשיו': 'cashews', 'פיסטוקים': 'pistachios',
  'זרעי צ׳יה': 'chia seeds', 'זרעי פשתן': 'flaxseed', 'גרעיני דלעת': 'pumpkin seeds',
  'גרעיני חמנייה': 'sunflower seeds', 'חמאת בוטנים': 'peanut butter', 'דבש': 'honey',
};
export type PortionHint = { original: string; query: string; grams: string; hint: string; recognized: boolean; displayName?: string };
const normalized = (name: string) => name.normalize('NFKC').replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g, '')
  .replace(/([א-ת])['’]/g, '$1׳').trim().toLowerCase().replace(/\s+/g, ' ');
export function foodSearchTerm(name: string) {
  const key = normalized(name);
  return Object.hasOwn(aliases, key) ? aliases[key] : key;
}
const ingredientStarts = new Set([
  ...Object.keys(aliases).map(name => name.split(' ')[0]),
  'שתי', 'שני', 'שלוש', 'שלושה', 'כפית', 'כפיות', 'כף', 'כפות', 'פרוסת', 'פרוסות',
]);
const englishQueries = new Set(Object.values(aliases).map(normalized));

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
      const recognized = Object.hasOwn(aliases, name) || englishQueries.has(name);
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
