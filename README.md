# Tiger8

Tiger8 is a Hebrew RTL fitness tracker with a React/Vite client, a Hono API, and a Neon Postgres database through Vercel.

The **Form Journal** interface opens on a selectable weekly training notebook. Selecting a date previews its plan; starting it logs a workout now without changing the weekly schedule. Paper and cobalt are the default, with a saved dark-mode preference respected. The shared palette for the React app and sign-in page lives in `public/form-journal.css`.

## Development

On a new machine, install Node.js 22 LTS with npm. Open a fresh terminal in the directory containing `package.json` and restore the locked dependencies (including TypeScript and the Vercel CLI):

```powershell
npm ci
```

To enable local sign-in and API access, authenticate **with Vercel** first. This is separate from signing into Tiger8 and does not require any app secrets. Complete the browser prompt, then link to the **existing** project using the team slug from its Vercel dashboard URL:

```powershell
npx vercel login
npx vercel link --yes --team <existing-team-slug> --project tiger8
```

After the CLI confirms the correct team and project, pull **Development** variables into `.env.local` on your private machine. Both `.env.local` and `.vercel/` are ignored by Git. Do not paste secret values into chat or commit them. If any required values are missing, configure them for Development in Vercel rather than copying Production credentials.

```powershell
npx vercel env pull .env.local --environment=development
```

Run the full application through the Vercel local runtime:

```powershell
npm run dev
```

Open `http://localhost:3000`. The standalone UI-only server is available with `npm run dev:web` at `http://localhost:5173`.

## Development Database

Keep development isolated from Preview and Production by creating a Neon branch from the existing Tiger8 Neon project. In the Neon dashboard, create a branch named `development`, then configure these Vercel project environment variables for **Development** only:

```text
POSTGRES_URL=<development branch connection string>
JWT_SECRET=<unique development secret>
APP_URL=http://localhost:3000
```

After pulling `.env.local`, apply the Drizzle schema only to the development database:

```powershell
npm run db:push
```

Never run this command until `POSTGRES_URL` points at the development branch. The application currently uses `@vercel/postgres`, so no second database client or connection abstraction is needed.

For a new Development database, run the complete bootstrap once:

```powershell
npm run db:bootstrap
```

This creates or updates the schema and seeds the shared exercise catalog. It is safe to rerun: the seed uses `ON CONFLICT DO NOTHING`. It does not create demo users or user data; workouts, history, plans, body-weight logs, PRs, weekly schedules, and supplements all belong to an authenticated user and should be created through the application as their screens are connected to the API.

## Food Journal (יומן תזונה)

- Get a [USDA FoodData Central API key](https://fdc.nal.usda.gov/api-key-signup/) and set `USDA_FDC_API_KEY` **server-side** in Vercel Development. Pull the environment again and restart the local server. Do not use a `VITE_` prefix. Set the key separately in any other environment where you intend to enable search.
- Before testing saved meals, run [the additive migration](migrations/0005_food_journal.sql) in the SQL editor of the **intended Neon development branch**. It creates one user-scoped table for confirmed meals, not a food catalog. `db:push` also includes this schema for a new development database. Do not point setup commands at Production.
- Open **יומן תזונה** in the sidebar or **עוד → יומן תזונה** on mobile. Try `2 ביצים קשות, 150 גרם אורז מבושל וכפית שמן זית`. Review the matched food, preparation and gram weight. Unrecognized ingredients can be searched explicitly in English or entered from a nutrition label. Requests are not made on every keystroke.
- Try `לארוחת בוקר אכלתי שתי ביצים קשות עם אבוקדו`. Local aliases handle common foods, niqqud, spelling variants, and English mixed with Hebrew. The Hebrew food label stays in the journal. `ביצים קשות` identifies hard-boiled eggs without guessing how many; `שתי ביצים קשות` suggests an editable 100 g based on two large eggs.
- Estimates use U.S. Department of Agriculture, Agricultural Research Service, [FoodData Central](https://fdc.nal.usda.gov/) (CC0). Only recognized food terms are searched automatically. If a Hebrew phrase is unknown, **תרגום והתאמה** sends only that selected text to the external text model after an explicit tap; suggestions go through the same editable USDA match and portion review. The translator cannot assign nutrient values or invent gram weights. Manual entry remains available.
- The vocabulary covers staples from the [Israeli Ministry of Health food groups](https://efsharibari.health.gov.il/eat-healthy/healthy-nutrition/the-nutritional-rainbow/nutritional-rainbow-diet/) and bilingual food references such as [פתיתים / Israeli couscous](https://en.wikipedia.org/wiki/Israeli_couscous), [בורגול / bulgur](https://he.wikipedia.org/wiki/בורגול) and [טרוטה / trout](https://he.wikipedia.org/wiki/טרוטה). Aliases are search terms, **not** substitutions: for instance, a match for ordinary couscous isn't automatically accepted for ptitim. Known names take precedence over a conflicting translation and uncertain translations require a food selection. USDA searches use the [documented POST format](https://fdc.nal.usda.gov/api-guide/) with a dataset array. Recognized terms are batched (up to six per Tiger8 request); a bounded per-instance cache reduces repeats.
- All `/api/food/*` endpoints go through the existing `api/route.ts` function. Reading the journal loads one local calendar day; editing portions recalculates locally; confirming a meal saves its nutrient snapshot with one idempotent request. It is not added to `/api/init`.

### Plate photos

Choose **צילום הצלחת** for camera or gallery, or **תיאור במילים** for text. On supported phones the camera input requests the rear camera; on desktop it normally opens a file picker. There is no live camera stream. JPEG, PNG and WebP files up to 12 MiB are resized and re-encoded in the browser. Picking a photo only previews it; **זיהוי האוכל בתמונה** explicitly sends the reduced JPEG for external recognition. Tiger8 does not save images, image URLs or filenames in Neon, browser storage or application logs. Groq processes the submitted image under its own data policy.

The authenticated `POST /api/food/plate` route uses `GROQ_API_KEY` and **`GROQ_VISION_MODEL`**, independent of `GROQ_MODEL` for the text coach. The default is `qwen/qwen3.8-27b`; use a Groq vision model available to your account that supports base64 image input and JSON mode. No new Vercel Function or database migration is needed. One explicit analysis makes one model call (provider quotas/pricing apply); the route bounds request size, time and user request rate. If the model or camera is unavailable, the text and label paths still work.

The photo supplies **candidate ingredients, not nutrition facts**. After checking the list, the client explicitly searches USDA, matches preparation, adds missing oils or sauces and enters the amount eaten. Each entry shows its calorie and protein contribution. Where USDA reports carbohydrate, fat and fiber, they appear in **מידע תזונתי נוסף**; incomplete totals, older meals and missing nutrients are not shown as zero.

Use **המשך לכמויות** to review ingredient cards. Exact supported matches go straight to portion entry; ambiguous preparations still require choosing a food. Search, retry and package-label entry stay on the affected card. Nutrition-source attribution is under **על הערכים התזונתיים**, outside the logging flow.

The [Hebrew preparation catalog](./src/features/food/data/preparations.json) covers grains, breads, pulses, vegetables, fish, chicken, dairy, tofu and nuts. Each entry supplies a Hebrew label, English search aliases and a reference description, not nutrient values. The expanded entries use the USDA [SR Legacy April 2018 dataset](https://fdc.nal.usda.gov/download-datasets/). When adding entries, reuse the query terms in the [ingredient aliases](./src/features/food/data/aliases.json) and distinguish dry from cooked or drained weights. Explicit preparations skip the subtype question. USDA's distribution-program suffix does not change a match; other differences still require manual review. Changing a choice preserves the entered grams.

Meal descriptions and ingredient searches offer local name completions without sending keystrokes to a provider. Selecting a USDA food displays its energy and protein per 100 g. If no weight was entered, the journal offers that record's household measures automatically; otherwise **אין משקל? בחירה לפי מידה** opens them on demand. Only choosing a measure changes the weight. If USDA has no measured portion for that food, no conversion is invented.

Design references: [Groq vision and JSON mode](https://console.groq.com/docs/vision), [mobile capture support and desktop fallback](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/capture), [USDA nutrient lookup](https://fdc.nal.usda.gov/api-guide/), and [FDA on serving size vs. amount eaten](https://www.fda.gov/food/nutrition-facts-label/how-understand-and-use-nutrition-facts-label).

### Israel-first catalog pilot (off by default)

For the full catalog, run `node scripts/import-israel-foods.mjs --full` to validate all Ministry food records, then `node scripts/import-israel-foods.mjs --full --apply` only with an explicitly verified `CATALOG_DATABASE_URL`. All foods are searchable by Hebrew source name. The 75 curated foods keep preferred labels and reviewed measures; other foods initially use grams. Unmatched source weights are reported, not reassigned. A hosted Preview must have an isolated database binding, not the default Production connection.

The [75-food pilot](./shared/israelPilot.json) uses the Israeli Ministry of Health [National Nutrition Database](https://data.gov.il/dataset/nutrition-database). Tiger8's labels are separate from source names, per-100-g nutrients and source-linked weights. Add or adjust units in [the catalog policy](./shared/israelCatalog.ts); never reuse a different food's conversion. Database snapshots of saved meals are not recalculated. USDA search and manual package entry remain available.

1. `npm run catalog:import` dry-runs the three official food, weight and unit resources, validates all pilot codes and prints counts. No database connection is opened. Do not copy raw data into Git. Dataset metadata says “Other (Open)” and provides no license URL; confirm reuse terms and attribution before publishing a copy.
2. On an **approved non-production target**, run only [the additive migration](./migrations/0006_israel_food_catalog.sql), not the full bootstrap schema. Set `CATALOG_DATABASE_URL` explicitly to the intended Neon database and run `npm run catalog:import -- --apply`. The import atomically upserts by Ministry code. It does not update meals, delete foods, or change Tiger8's preferred names.
3. For that environment set server `ISRAEL_FOOD_PILOT=1` and build-time `VITE_ISRAEL_FOOD_PILOT=1`. The picker loads the verified catalog once per editor; choosing a result selects its Ministry code without a second keyword search. Unavailable basmati is not recommended as an exact match. An explicitly accepted cooked-white-rice estimate remains labelled as an estimate.
4. Verify eggs, rice, tuna, and a pre-existing meal before promotion. Disable the flags and rebuild to roll back the picker; saved nutrient and weight snapshots remain readable. Production import and rollout require separate approval.

## Verification

The trainer and opt-in food translation share the server-side `GROQ_MODEL` setting (default `openai/gpt-oss-120b`), separate from the vision model. The trainer uses only the recent conversation, not saved workouts, and renders final replies as direction-aware plain text. A truncated or unusable provider reply is reported as an error rather than shown as complete advice.

```powershell
npm run type-check
npm run test:food
npm run build
```

With `npm run dev` running, run the Development smoke suite from a second terminal. It verifies public routes, email/password signup, authenticated bootstrap data, and the live AI coach:

```powershell
$env:QA_BASE_URL = 'http://localhost:3000'
npm run qa:smoke
```

The suite reports Google OAuth as skipped until Development has `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. After configuring both, require the Google redirect as part of QA:

```powershell
$env:QA_REQUIRE_GOOGLE = '1'
npm run qa:smoke
```
