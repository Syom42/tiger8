import pilot from './israelPilot.json' with { type: 'json' };
import type { IsraelFood, IsraelPortion } from './food.js';

const units = {
  egg:[102,103,104], protein:[905,906,1229,1230,1231,102,103,104,501,502,503,1207,800,801,802,803], dairy:[600,602,603,604,300,500],
  drink:[200,201], grain:[200,201,800,801,802,803], bread:[1226,1227,500,501,502,503,100],
  spread:[300,301,302,400,401], dish:[1204,100,800,801,802,803], produce:[100,102,103,104,1211,1212,1217,1205,200,207,801,802,803],
  nuts:[1218,100,300],
};
export const israelPilot = Object.entries(pilot).flatMap(([group, foods]) =>
  Object.entries(foods).map(([id,name]) => ({code:Number(id),name,group:group as keyof typeof units})));

export function catalogFoods(rows: {code:number;sourceName:string;nutrients:Pick<IsraelFood,'kcal100'|'protein100'>;portions:IsraelPortion[]}[]): IsraelFood[] {
  const curated = israelPilot.map(({code,name,group}) => {
    const row = rows.find(r => r.code === code);
    if (!row) throw Error(`Missing Israeli pilot food ${code}; run catalog:import`);
    const portions = units[group].flatMap(unit => row.portions.filter(p=>p.unit===unit));
    return {...row.nutrients,name,fdcId:null,israelCode:code,sourceName:row.sourceName,portions};
  });
  const codes = new Set(curated.map(f=>f.israelCode));
  return [...curated, ...rows.filter(r=>!codes.has(r.code)).map(r=>({
    ...r.nutrients,name:r.sourceName,sourceName:r.sourceName,fdcId:null,israelCode:r.code,
    // Until a food has a reviewed policy, offer grams rather than guess which measure is appropriate.
    portions:[],
  }))];
}

const key = (s:string) => s.normalize('NFKC').toLowerCase().replace(/[\u0591-\u05c7'’׳״"]/g,'').trim();
const aliases:Record<number,string> = {
  1564:'ביצים ביצים קשות egg eggs',503:'קוטג קוטג׳ cottage',825:'חזה עוף chicken breast',
  9707:'יוגורט פרו protein yogurt',1360:'טונה במים tuna',8213:'תמרים מגהול',8199:'קוואקר oats',
  2721:'rice cooked',8552:'אטריות pasta',9667:'פיתות pita',3225:'בננות banana',
};
export function findIsraelFoods(foods:IsraelFood[], text:string) {
  const words = key(text).split(/\s+/).filter(Boolean);
  const term=words.join(' ');
  const matches=foods.filter(f => words.every(w => key(`${f.name} ${f.sourceName} ${aliases[f.israelCode] ?? ''}`).includes(w)));
  if(term) matches.sort((a,b)=>Number(key(b.name)===term)-Number(key(a.name)===term) || Number(key(b.name).startsWith(term))-Number(key(a.name).startsWith(term)));
  return matches.slice(0,8);
}
