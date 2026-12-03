import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

// Exercise both TS projects with the existing loader; no .env or network access.
process.env.GROQ_API_KEY = 'test-fixture';
process.env.GROQ_VISION_MODEL = 'fixture-vision';
const vite = await createServer({ configFile: false, envDir: false, appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false, watch: null } });
after(() => vite.close());
const { splitMeal, foodCompletions, foodSearchTerm, suggestedFood, localDay, resolveFoodTranslation } = await vite.ssrLoadModule('/src/features/food/portions.ts');
const { foodChoices, referenceQuery, matchingPreparation, preparationLabels } = await vite.ssrLoadModule('/src/features/food/foodChoices.ts');
const { nutritionTotal, mealInput, portionNutrient } = await vite.ssrLoadModule('/shared/food.ts');
const { normalizeFoods, normalizePortions } = await vite.ssrLoadModule('/server/services/foodSearch.ts');
const { plateResult } = await vite.ssrLoadModule('/shared/plate.ts');
const { plateInput, inspectPlate } = await vite.ssrLoadModule('/server/services/plate.ts');
const { readTranslation } = await vite.ssrLoadModule('/server/services/foodTranslation.ts');
const { askCoach } = await vite.ssrLoadModule('/server/services/coach.ts');
const { coachHistory } = await vite.ssrLoadModule('/src/features/coach/api.ts');

test('bilingual meal parsing scales explicit weights and discloses count assumptions', () => {
  const hebrew = splitMeal('אכלתי 2 ביצים קשות, 0.15 ק״ג אורז מבושל וכפית שמן זית');
  assert.deepEqual(hebrew.map(i => i.grams), ['100', '150', '4.5']);
  assert.ok(hebrew.every(i => i.recognized));
  assert.ok(hebrew[0].hint && hebrew[2].hint);
  const english = splitMeal('I ate 2 hard-boiled eggs and 150 grams cooked rice');
  assert.deepEqual(english.map(i => i.grams), ['100', '150']);
  assert.equal(splitMeal('rice')[0].grams, '');
  assert.equal(splitMeal('an unrecognized ingredient')[0].recognized, false);
  assert.deepEqual(splitMeal('אכלתי שתי ביצים קשות עם פרוסת לחם מלא.').map(p => [p.query,p.grams]), [
    ['egg whole hard-boiled','100'], ['whole wheat bread','28'],
  ]);
  assert.deepEqual(splitMeal('I had two hard-boiled eggs with rice').map(p => p.grams), ['100','']);
  assert.deepEqual(splitMeal('יוגורט וניל, וכפית שמן זית').map(p => p.original), ['יוגורט וניל','כפית שמן זית']);
});

test('rice offers Hebrew preparation choices without confusing rice products or dry weights', () => {
  const options = text => foodChoices(splitMeal(text)[0].query);
  assert.deepEqual(options('אורז').map(p => p.label), [
    'אורז לבן מבושל', 'אורז מלא מבושל', 'אורז לבן יבש (לפני בישול)', 'אורז מלא יבש (לפני בישול)',
  ]);
  assert.equal(options('אורז יבש').length, 2);
  assert.ok(options('אורז מבושל').every(p => p.label.endsWith('מבושל')));
  const [line] = splitMeal('150 גרם אורז מלא מבושל');
  const rice = { name:'Rice, brown, long-grain, cooked', fdcId:42 };
  assert.equal(line.grams, '150');
  assert.equal(referenceQuery(line.query), rice.name);
  const others = [{name:'Rice, brown, long-grain, raw'}, {name:'Crackers, rice'}];
  assert.equal(matchingPreparation(line.query, others), null);
  assert.equal(matchingPreparation(line.query, [...others, rice]), rice);
  assert.equal(matchingPreparation('rice', [rice]), null);
  assert.equal(options('פריכיות אורז').length, 0);
});

test('expanded catalog separates ingredients from spreads and preserves explicit preparations', () => {
  for (const [label, reference] of preparationLabels) {
    const lines = splitMeal(`150 גרם ${label}`);
    assert.deepEqual(lines.map(l => [l.grams, l.recognized, referenceQuery(l.query)]), [['150', true, reference]], label);
  }
  const options = text => foodChoices(splitMeal(text)[0].query).map(p => p.reference);
  assert.ok(options('גרגירי חומוס').every(s => s.startsWith('Chickpeas')));
  assert.deepEqual(options('ממרח חומוס'), ['Hummus, home prepared', 'Hummus, commercial']);
  const [pasta, cashews] = splitMeal('150 גרם פסטה מלאה מבושלת וקשיו קלוי ללא מלח');
  assert.ok(pasta.recognized && cashews.recognized);
  assert.equal(pasta.grams, '150');
  const correct = {name:"Pasta, whole-wheat, cooked (Includes foods for USDA's Food Distribution Program)"};
  assert.equal(matchingPreparation(pasta.query, [{name:'Pasta, whole-wheat, dry'}, correct]), correct);
  assert.equal(referenceQuery(cashews.query), 'Nuts, cashew nuts, dry roasted, without salt added');
});

test('autocomplete preserves the rest of the meal, weight and Hebrew conjunction', () => {
  for (const prefix of ['150 גרם ', 'ביצה, ', 'ביצה ו']) {
    assert.ok(foodCompletions(prefix + 'אורז מלא מב').some(o => o.value === prefix + 'אורז מלא מבושל'));
  }
  assert.deepEqual(foodCompletions('150 גרם '), []);
  assert.deepEqual(foodCompletions('ביצה, xyz'), []);
});

test('USDA supplementary nutrients are scaled by portion; a missing field is not zero', () => {
  const [reference] = normalizeFoods({ foods: [{ fdcId: 1, description: 'fixture', foodNutrients:
    [[1008,120,'KCAL'],[1003,5,'G'],[1005,20,'G'],[1004,0,'G'],[1079,2,'G']].map(([nutrientId,value,unitName]) => ({nutrientId,value,unitName})) }] });
  const items = [{...reference, grams:150}];
  assert.equal(portionNutrient(items,'fiber100'),3);
  assert.equal(portionNutrient(items,'fat100'),0);
  assert.equal(portionNutrient(items,'carb100'),30);
  assert.equal(portionNutrient([...items,{...items[0],fiber100:undefined}],'fiber100'),null);
});

test('plate route accepts only bounded inline JPEGs and bounded ingredient suggestions', () => {
  assert.equal(plateInput.safeParse({image:'https://example.invalid/plate.jpg'}).success,false);
  assert.equal(plateInput.safeParse({image:'data:image/jpeg;base64,'+Buffer.from('not a photo').toString('base64')}).success,false);
  assert.equal(plateInput.safeParse({image:'data:image/jpeg;base64,'+'A'.repeat(1_000_004)}).success,false);
  const candidate = {label:'אורז',query:'rice cooked',grams:190,kcal:300};
  assert.deepEqual(plateResult.parse({foods:[candidate]}),{foods:[{label:'אורז'}]});
  assert.equal(plateResult.safeParse({foods:[{label:'rice'}]}).success,false);
  assert.equal(plateResult.safeParse({foods:Array(7).fill(candidate)}).success,false);
  assert.deepEqual(plateResult.parse({foods:[]}),{foods:[]});
});

test('household measures read naturally in Hebrew without dropping qualifiers or doubling quantities', async () => {
  const {measureLabel} = await vite.ssrLoadModule('/src/features/food/measureLabel.ts');
  assert.equal(measureLabel('1 cup', 1.5), 'כוס וחצי');
  assert.equal(measureLabel('1 tbsp', 0.5), 'חצי כף');
  assert.equal(measureLabel('1/2 cup, chopped', 2), 'כוס (קצוץ)');
  assert.equal(measureLabel('1 large', 1), 'יחידה גדולה');
  assert.equal(measureLabel('1 oz yields', 1), null);
  assert.equal(measureLabel('Quantity not specified', 1), null);
});

test('household portions retain the USDA quantity and unit rather than assuming one serving', () => {
  assert.deepEqual(normalizePortions({foodPortions:[
    {amount:'3', measureUnit:{name:'undetermined'},modifier:'oz',gramWeight:'85'},
    {amount:null,portionDescription:'1 cup, chopped',gramWeight:136},
    {amount:1,gramWeight:50,measureUnit:{name:'undetermined'}},
    {amount:1,modifier:'cup',gramWeight:null},
  ]}), [{label:'3 oz',grams:85},{label:'1 cup, chopped',grams:136}]);
});

test('Israel pilot suggestions retain source identity and offer only food-specific measures', async () => {
  const {catalogFoods,findIsraelFoods,israelPilot}=await vite.ssrLoadModule('/shared/israelCatalog.ts');
  const rows=israelPilot.map(({code,name})=>({code,sourceName:name,nutrients:{protein100:10,kcal100:100},portions:[]}));
  const egg=rows.find(f=>f.code===1564);
  egg.portions=[{unit:200,label:'כוס',grams:136},{unit:103,label:'יחידה בינונית',grams:49.5},{unit:300,label:'כף',grams:8.5}];
  const foods=catalogFoods(rows);
  const [picked]=findIsraelFoods(foods,'ביצים');
  assert.deepEqual(picked.portions,[egg.portions[1]]);
  const {items}=mealInput.parse({name:'ארוחה', date:'2026-01-01',items:[{...picked,grams:2*picked.portions[0].grams}]});
  assert.deepEqual([items[0].grams,items[0].israelCode,items[0].fdcId],[99,1564,null]);
  assert.equal(foods.length,75);
  const extra={code:50001,sourceName:'מזון נוסף',nutrients:{protein100:2,kcal100:80},portions:egg.portions};
  const extended=catalogFoods([...rows,extra]);
  const [outsidePilot]=findIsraelFoods(extended,'מזון נוסף');
  assert.deepEqual([outsidePilot.israelCode,outsidePilot.portions],[50001,[]]);
  for (const f of foods) assert.ok(findIsraelFoods(foods,f.name).some(hit=>hit.israelCode===f.israelCode));
  assert.deepEqual(findIsraelFoods(foods,'בסמטי'),[]);
  assert.equal(findIsraelFoods(foods,'אורז לבן מבושל')[0].israelCode,2721);
  assert.deepEqual(findIsraelFoods(foods,'אורז יבש'),[]);
  assert.throws(()=>catalogFoods(rows.slice(1)),/Missing Israeli pilot food/);
});

test('orange logging accepts Hebrew and selects the fresh fruit, not juice or marmalade', () => {
  const [hint] = splitMeal('תפוז');
  assert.equal(hint.recognized, true);
  assert.equal(hint.grams, '');
  const fruit = {name:'Orange, raw'};
  const others = [{name:'Marmalade, orange'}, {name:'Orange juice, raw'}];
  assert.equal(suggestedFood(foodSearchTerm(' תפוז '), [...others,fruit]),fruit);
  assert.equal(suggestedFood(hint.query,others),null);
  assert.equal(suggestedFood('orange juice',[fruit]),null);
});

test('natural Hebrew preserves preparation, count assumptions, and the original food label', () => {
  for (const text of ['ביצים קשות','בֵּיצִים קָשׁוֹת']) {
    const [item] = splitMeal(text);
    assert.deepEqual([item.query,item.grams,item.displayName,item.recognized],['egg whole hard-boiled','','ביצים קשות',true]);
  }
  const meal = splitMeal('לארוחת בוקר אכלתי שתי ביצים קשות עם avocado');
  assert.deepEqual(meal.map(i=>[i.query,i.grams,i.recognized]),[['egg whole hard-boiled','100',true],['avocado','',true]]);
  const grains = splitMeal('כוס בורגול מבושל, 150 גרם קינואה מבושלת וטונה במים');
  assert.deepEqual(grains.map(i=>[i.query,i.grams]),[['bulgur cooked',''],['quinoa cooked','150'],['tuna canned water','']]);
  assert.notEqual(foodSearchTerm('גרגירי חומוס'),foodSearchTerm('ממרח חומוס'));
  assert.notEqual(foodSearchTerm('פתיתים'),foodSearchTerm('קוסקוס'));
  assert.notEqual(foodSearchTerm('טונה במים'),foodSearchTerm('טונה בשמן'));
  assert.equal(foodSearchTerm("זרעי צ'יה"),'chia seeds');
});

test('external translation cannot silently omit foods, invent quantities, or supply nutrition', () => {
  const source='180 גרם פורל וקולרבי';
  const fish={source:'180 גרם פורל',query:'trout',kcal:500};
  const veg={source:'קולרבי',query:'kohlrabi'};
  const parse=foods=>readTranslation(source,JSON.stringify({foods}));
  assert.deepEqual(parse([fish,veg]).foods,[{source:fish.source,query:'trout'},veg]);
  assert.throws(()=>parse([fish]));
  assert.throws(()=>parse([{...fish,source:'פורל'},veg]));
  assert.throws(()=>parse([{...fish,source:'200 גרם פורל'},veg]));
  const corrected = resolveFoodTranslation('180 גרם פורל אפוי','perch baked');
  assert.deepEqual([corrected.query,corrected.grams,corrected.needsReview], ['trout baked','180',false]);
  const unknown = resolveFoodTranslation('עלי מנגולד','swiss chard');
  assert.equal(unknown.needsReview,true);
  assert.equal(unknown.grams,'');
});

test('long coach chats keep the latest question and render only complete final answers', async t => {
  const messages=Array.from({length:25},(_,i)=>({role:i%2?'assistant':'user',content:`message ${i}`}));
  const recent=coachHistory(messages);
  assert.equal(recent[0].role,'user');
  assert.equal(recent.at(-1).content,'message 24');
  assert.ok(recent.length<=12);
  const provider=t.mock.method(globalThis,'fetch',async (_url,init)=>{
    const {messages:sent}=JSON.parse(init.body);
    assert.equal(sent.at(-1).content,'message 24');
    return Response.json({choices:[{finish_reason:'stop',message:{reasoning:'private fixture',content:'תשובה קצרה.\nעוד שורה.'}}]});
  });
  assert.equal(await askCoach({messages:recent}),'תשובה קצרה.\nעוד שורה.');
  provider.mock.mockImplementation(async()=>Response.json({choices:[{finish_reason:'length',message:{content:'unfinished'}}]}));
  await assert.rejects(askCoach({messages:recent}),e=>e.status===502);
});

test('plate service uses its own model and handles unavailable or malformed recognition explicitly', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(init.body);
    assert.equal(body.model,'fixture-vision');
    assert.equal(body.messages[0].content[1].image_url.url,'fixture');
    return Response.json({choices:[{message:{content:'{"foods":[]}'}}]});
  });
  const signal = new AbortController().signal;
  assert.deepEqual(await inspectPlate('fixture',signal),{foods:[]});
  mock.mock.mockImplementation(async () => Response.json({}, {status:429}));
  await assert.rejects(inspectPlate('fixture',signal), e => e.status === 429);
  mock.mock.mockImplementation(async () => Response.json({choices:[{message:{content:'not JSON'}}]}));
  await assert.rejects(inspectPlate('fixture',signal), e => e.status === 502);
});

test('omits unknown nutrients, preserves genuine zero and never treats kJ as kcal', () => {
  const food = (id, a, b) => ({ fdcId: id, description: 'Test', foodNutrients: [a, b] });
  const calorie = { nutrientId: 1008, value: 880, unitName: 'KCAL' };
  const protein = { nutrientId: 1003, value: 0, unitName: 'G' };
  const out = normalizeFoods({ foods: [
    food(1, calorie, protein), food(2, calorie, { ...protein, value: null }),
    food(3, { ...calorie, unitName: 'kJ' }, protein), food(4, { ...calorie, nutrientId: 2048 }, protein),
  ] });
  assert.deepEqual(out.map(i => [i.fdcId, i.kcal100, i.protein100]), [[1,880,0],[4,880,0]]);
  assert.equal(suggestedFood('rice', [{name:'Rice noodles, cooked'}]), null);
  const boiled = {name: 'Egg, whole, cooked, hard-boiled'};
  assert.equal(suggestedFood('egg whole hard-boiled', [{name:'Egg, whole, fried'}, boiled]), boiled);
});

test('totals use confirmed per-100g snapshots; invalid dates and portions are not saved', () => {
  const item = { name: 'Egg', fdcId: 173424, kcal100: 155, protein100: 12.6, grams: 50 };
  const meal = { name:'Lunch', date:'2024-02-29', items:[item, { ...item, grams:25 }] };
  assert.ok(mealInput.safeParse(meal).success);
  const sum = nutritionTotal(meal.items);
  assert.equal(sum.kcal, 116.25);
  assert.ok(Math.abs(sum.protein - 9.45) < 0.00001);
  assert.equal(mealInput.safeParse({ ...meal, date:'2025-02-29' }).success, false);
  assert.equal(mealInput.safeParse({ ...meal, items:[{ ...item, grams:0 }] }).success, false);
  assert.equal(localDay(new Date(2026, 0, 1, 0, 1)), '2026-01-01');
});
