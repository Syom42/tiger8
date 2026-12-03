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

- Before testing saved meals, run [the additive migration](migrations/0005_food_journal.sql) in the SQL editor of the **intended Neon development branch**. It creates one user-scoped table for confirmed meals, not a food catalog. `db:push` also includes this schema for a new development database. Do not point setup commands at Production.
- All `/api/food/*` endpoints go through the existing `api/route.ts` function. Reading the journal loads one local calendar day; editing portions recalculates locally; confirming a meal saves its nutrient snapshot with one idempotent request. It is not added to `/api/init`.

### Plate photos

Choose **צילום הצלחת** for camera or gallery, or **תיאור במילים** for text. On supported phones the camera input requests the rear camera; on desktop it normally opens a file picker. There is no live camera stream. JPEG, PNG and WebP files up to 12 MiB are resized and re-encoded in the browser. Picking a photo only previews it; **זיהוי האוכל בתמונה** explicitly sends the reduced JPEG for external recognition. Tiger8 does not save images, image URLs or filenames in Neon, browser storage or application logs. Groq processes the submitted image under its own data policy.

The authenticated `POST /api/food/plate` route uses `GROQ_API_KEY` and **`GROQ_VISION_MODEL`**, independent of `GROQ_MODEL` for the text coach. The default is `qwen/qwen3.8-27b`; use a Groq vision model available to your account that supports base64 image input and JSON mode. No new Vercel Function or database migration is needed. One explicit analysis makes one model call (provider quotas/pricing apply); the route bounds request size, time and user request rate. If the model or camera is unavailable, the text and label paths still work.

Groq returns only short Hebrew ingredient names. After review, each name prefills a search of the Israeli catalog. The user selects a specific record and portion; unmatched foods can be entered from a package. No USDA service is called, and previous meal snapshots are preserved.

### Israel-first catalog pilot (off by default)

For the full catalog, run `node scripts/import-israel-foods.mjs --full` to validate all Ministry food records, then `node scripts/import-israel-foods.mjs --full --apply` only with an explicitly verified `CATALOG_DATABASE_URL`. All foods are searchable by Hebrew source name. The 75 curated foods keep preferred labels and reviewed measures; other foods initially use grams. Unmatched source weights are reported, not reassigned. A hosted Preview must have an isolated database binding, not the default Production connection.

The [75-food pilot](./shared/israelPilot.json) uses the Israeli Ministry of Health [National Nutrition Database](https://data.gov.il/he/datasets/ministry-health/nutrition-database). Tiger8's labels are separate from source names, per-100-g nutrients and source-linked weights. Add or adjust units in [the catalog policy](./shared/israelCatalog.ts); never reuse a different food's conversion. Database snapshots of saved meals are not recalculated. Manual package entry remains available.

1. `npm run catalog:import` dry-runs the three official food, weight and unit resources, validates all pilot codes and prints counts. No database connection is opened. Do not copy raw data into Git. The [Data.gov.il dataset license](https://data.gov.il/he/terms-of-use) permits commercial reuse and adaptation. Credit the Ministry, distinguish Tiger8 estimates from source values, and do not imply endorsement. Check for superseding dataset-specific terms on future imports.
2. On an **approved non-production target**, run only [the additive migration](./migrations/0006_israel_food_catalog.sql), not the full bootstrap schema. Set `CATALOG_DATABASE_URL` explicitly to the intended Neon database and run `npm run catalog:import -- --apply`. The import atomically upserts by Ministry code. It does not update meals, delete foods, or change Tiger8's preferred names.
3. For that environment set server `ISRAEL_FOOD_PILOT=1`. The picker loads the verified catalog once per editor; choosing a result selects its Ministry code without a second keyword search. Unavailable basmati is not recommended as an exact match. An explicitly accepted cooked-white-rice estimate remains labelled as an estimate.
4. Verify eggs, rice, tuna, and a pre-existing meal before promotion. Restore the previous deployment to roll back the picker; saved nutrient and weight snapshots remain readable. Production import and rollout require separate approval.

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
