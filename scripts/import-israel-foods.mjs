import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createPool } from '@vercel/postgres';

const pilot = JSON.parse(await readFile(new URL('../shared/israelPilot.json', import.meta.url), 'utf8'));
const ids = Object.values(pilot).flatMap(group => Object.keys(group).map(Number));
if (ids.length !== 75 || new Set(ids).size !== ids.length) throw Error('Expected 75 distinct pilot codes');

async function source(resource, fields, filters) {
  const rows = [];
  for (;;) {
    const url = new URL('https://data.gov.il/api/3/action/datastore_search');
    url.search = new URLSearchParams({resource_id:resource, fields, limit:'500', offset:String(rows.length), sort:'_id asc', filters:JSON.stringify(filters)});
    const res = await fetch(url, { signal:AbortSignal.timeout(60000) });
    if (!res.ok) throw Error(`Source ${resource}: HTTP ${res.status}`);
    const data = await res.json();
    if (!data.success) throw Error(`Source ${resource} rejected the query`);
    rows.push(...data.result.records);
    if (rows.length >= data.result.total) return rows;
    if (!data.result.records.length) throw Error(`Source ${resource} pagination incomplete`);
  }
}
export async function loadPilot(full = false) {
const [foods, weights, units] = await Promise.all([
  source('c3cb0630-0650-46c1-a068-82d575c094b2','Code,shmmitzrach,food_energy,protein,carbohydrates,total_fat,total_dietary_fiber',full ? {} : {Code:ids}),
  source('755d28c0-75f7-40e1-9c8c-ecdd106f9b2d','mmitzrach,mida,mishkal',full ? {} : {mmitzrach:ids}),
  source('98fb46fe-e8de-4067-94d2-b0a8ea4269da','smlmida,shmmida',{}),
]);
function number(raw, max, field) {
  if (raw == null || String(raw).trim() === '' || !Number.isFinite(Number(raw)) || Number(raw)<0 || Number(raw)>max) throw Error(`Invalid ${field}: ${raw}`);
  return Number(raw);
}
const rows = (full ? foods.map(f => Number(f.Code)) : ids).map(code => {
  const hits = foods.filter(f => Number(f.Code) === code);
  if (hits.length !== 1 || !hits[0].shmmitzrach?.trim()) throw Error(`Missing or ambiguous source food ${code}`);
  const f = hits[0];
  const nutrients = {kcal100:number(f.food_energy,1000,`${code}: energy`),protein100:number(f.protein,100,`${code}: protein`)};
  for (const [field,key] of [['carbohydrates','carb100'],['total_fat','fat100'],['total_dietary_fiber','fiber100']]) {
    if (f[field] != null && String(f[field]).trim() !== '') nutrients[key]=number(f[field],100,`${code}: ${field}`);
  }
  const portions = weights.filter(w=>Number(w.mmitzrach)===code).map(w=>{
    const label=units.find(u=>Number(u.smlmida)===Number(w.mida))?.shmmida?.trim();
    const grams=number(w.mishkal,5000,`${code}: portion`);
    if (!label || !grams) throw Error(`Invalid portion ${code}/${w.mida}`);
    return {unit:Number(w.mida),label,grams};
  });
  return {code,source_name:f.shmmitzrach.trim(),nutrients,portions};
});
const linked = rows.reduce((count,row)=>count+row.portions.length,0);
console.log(`Validated ${rows.length} foods, ${linked} linked weights and ${units.length} Hebrew unit definitions. Unmatched source weight rows: ${weights.length-linked}.`);
return rows;
}
export async function writePilot(db,rows) {
  await db.query(`insert into israel_food_catalog (code,source_name,nutrients,portions)
    select * from jsonb_to_recordset($1::jsonb) as r(code integer,source_name text,nutrients jsonb,portions jsonb)
    on conflict (code) do update set source_name=excluded.source_name,nutrients=excluded.nutrients,portions=excluded.portions`,[JSON.stringify(rows)]);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
const args = process.argv.slice(2);
if (args.some(arg=>!['--apply','--full'].includes(arg))) throw Error('Use --full and/or --apply');
const apply = args.includes('--apply');
if (apply && !process.env.CATALOG_DATABASE_URL) throw Error('Set CATALOG_DATABASE_URL explicitly; the regular application URL is never used.');
const rows=await loadPilot(args.includes('--full'));
if (apply) {
  const pool = createPool({connectionString:process.env.CATALOG_DATABASE_URL});
  try {
    await writePilot(pool,rows);
    console.log('Catalog imported. No meals were modified.');
  } finally { await pool.end(); }
} else console.log('Dry run only. No database connection opened.');
}
