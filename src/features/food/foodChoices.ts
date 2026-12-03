import preparations from './data/preparations.json';

export const preparationLabels = new Map(preparations.map(p => [p.label, p.reference]));
const description = (s: string) => s.trim().toLowerCase().replace(/ \(includes foods for usda's food distribution program\)$/, '');
const referenceLabels = new Map(preparations.map(p => [description(p.reference), p.label]));
export const foodResultLabel = (name: string) => referenceLabels.get(description(name)) ?? name;

export function foodChoices(query: string) {
  const key = query.trim().toLowerCase();
  return preparations.filter(p => p.queries.includes(key) || p.reference.toLowerCase() === key);
}

export function referenceQuery(query: string) {
  const choices = foodChoices(query);
  return choices.length === 1 ? choices[0].reference : query;
}

export function matchingPreparation<T extends { name: string }>(query: string, matches: T[]) {
  const [choice, other] = foodChoices(query);
  // SR Legacy sometimes appends a distribution-program note, not a different preparation.
  return choice && !other ? matches.find(m => description(m.name) === description(choice.reference)) ?? null : null;
}
