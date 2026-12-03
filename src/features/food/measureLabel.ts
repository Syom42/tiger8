const units: Record<string, [string, string, string]> = {
  cup: ['כוס', 'כוסות', 'שתי כוסות'], tbsp: ['כף', 'כפות', 'שתי כפות'],
  tsp: ['כפית', 'כפיות', 'שתי כפיות'], slice: ['פרוסה', 'פרוסות', 'שתי פרוסות'],
  piece: ['חתיכה', 'חתיכות', 'שתי חתיכות'], serving: ['מנה', 'מנות', 'שתי מנות'],
  steak: ['סטייק', 'סטייקים', 'שני סטייקים'], oz: ['אונקיה', 'אונקיות', 'שתי אונקיות'],
  large: ['יחידה גדולה', 'יחידות גדולות', 'שתי יחידות גדולות'],
  medium: ['יחידה בינונית', 'יחידות בינוניות', 'שתי יחידות בינוניות'],
  small: ['יחידה קטנה', 'יחידות קטנות', 'שתי יחידות קטנות'],
};
const modifiers: Record<string, string> = { chopped:'קצוץ', sliced:'פרוס', diced:'חתוך לקוביות', shredded:'מגורר', mashed:'מעוך' };

export function measureLabel(label: string, multiple: number) {
  const text = label.toLowerCase().trim().replace(/\btablespoons?\b/g, 'tbsp').replace(/\bteaspoons?\b/g, 'tsp');
  const m = /^(?:(\d*\.?\d+|\d+\/\d+)\s+)?(cups?|tbsp|tsp|slices?|pieces?|servings?|steaks?|oz|large|medium|small)(?:,\s*(\w+))?$/.exec(text);
  if (!m || (m[3] && !Object.hasOwn(modifiers, m[3]))) return null;
  const [num, den = 1] = (m[1] ?? '1').split('/').map(Number);
  const n = num / den * multiple;
  if (!Number.isFinite(n) || n <= 0) return null;
  const [one, plural, two] = units[m[2].replace(/s$/, '')];
  const quantity = n === 1 ? one : n === 2 ? two : n === 0.5 ? `חצי ${one}` : n === 0.25 ? `רבע ${one}`
    : n === 1.5 ? `${one} וחצי` : `${n.toLocaleString('he-IL', {maximumFractionDigits:3})} ${plural}`;
  return m[3] ? `${quantity} (${modifiers[m[3]]})` : quantity;
}
