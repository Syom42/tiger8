import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { bodyLimit } from 'hono/body-limit';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { mealDate, mealInput } from '../../shared/food.js';
import { db } from '../db/client.js';
import { foodMeals, israelFoodCatalog } from '../db/schema.js';
import { catalogFoods } from '../../shared/israelCatalog.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { listPortions, searchFoods } from '../services/foodSearch.js';
import { inspectPlate, plateInput } from '../services/plate.js';
import { translateFood } from '../services/foodTranslation.js';
import { MAX_PLATE_BYTES } from '../../shared/plate.js';
import type { AppEnv } from '../types.js';

const app = new Hono<AppEnv>();
app.use('/food/*', requireAuth);
const mealId = zValidator('param', z.object({ id: z.string().uuid() }));
const fields = { id: foodMeals.id, name: foodMeals.name, date: foodMeals.date, items: foodMeals.items };

app.get('/food/israel', async c => process.env.ISRAEL_FOOD_PILOT === '1'
  ? c.json(catalogFoods(await db.select().from(israelFoodCatalog))) : c.notFound());

app.post('/food/plate', rateLimit({ key: 'food-plate', max: 4, windowMs: 60_000 }),
  bodyLimit({ maxSize: 4 * Math.ceil(MAX_PLATE_BYTES / 3) + 128, onError: c => c.json({ error: 'plate too large' }, 413) }),
  zValidator('json', plateInput, (result, c) => {
    if (!result.success) return c.json({ error: 'invalid plate image' }, 400);
  }), async c => {
    c.header('Cache-Control', 'no-store');
    return c.json(await inspectPlate(c.req.valid('json').image, c.req.raw.signal));
  });

app.post('/food/translate', rateLimit({ key: 'food-translate', max: 8, windowMs: 60_000 }),
  zValidator('json', z.object({ text: z.string().trim().min(1).max(1200) })), async c => {
    c.header('Cache-Control', 'no-store');
    return c.json(await translateFood(c.req.valid('json').text));
  });

app.post('/food/search', rateLimit({ key: 'food-search', max: 12, windowMs: 60_000 }),
  zValidator('json', z.object({ queries: z.array(z.string().trim().min(2).max(100)).min(1).max(6) })), async c => {
    const queries = [...new Set(c.req.valid('json').queries)];
    return c.json(await Promise.all(queries.map(async query => ({ query, foods: await searchFoods(query) }))));
  });

app.get('/food/portions/:id', rateLimit({ key: 'food-portions', max: 20, windowMs: 60_000 }),
  zValidator('param', z.object({ id: z.string().regex(/^[1-9]\d{0,9}$/) })), async c =>
    c.json(await listPortions(c.req.valid('param').id)));

app.get('/food/meals', zValidator('query', z.object({ date: mealDate })), async c =>
  c.json(await db.select(fields).from(foodMeals)
    .where(and(eq(foodMeals.userId, c.get('uid')), eq(foodMeals.date, c.req.valid('query').date)))
    .orderBy(desc(foodMeals.createdAt), desc(foodMeals.id))));

app.put('/food/meals/:id', mealId, zValidator('json', mealInput), async c => {
  const input = c.req.valid('json');
  const [meal] = await db.insert(foodMeals).values({ userId: c.get('uid'), id: c.req.valid('param').id, ...input })
    .onConflictDoUpdate({ target: [foodMeals.userId, foodMeals.id], set: input }).returning(fields);
  return c.json(meal);
});

app.delete('/food/meals/:id', mealId, async c => {
  const removed = await db.delete(foodMeals)
    .where(and(eq(foodMeals.userId, c.get('uid')), eq(foodMeals.id, c.req.valid('param').id)))
    .returning({ id: foodMeals.id });
  return removed.length ? c.json({ ok: true }) : c.json({ error: 'meal not found' }, 404);
});
export default app;
