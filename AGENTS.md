# Working on Tiger8

These instructions apply across the repository. Tiger8 is a Hebrew, right-to-left fitness tracker with a React/Vite client, a Capacitor Android wrapper, a Hono API on Vercel, and Neon Postgres. See [the README](./README.md) for environment setup.

## Where to make changes

- **Client:** Start in `src/app/screens/` for screen behavior, `src/app/components/` for reusable controls, and `src/features/` for feature-specific logic and requests. Edit source, not generated `dist/` assets. The React app and standalone sign-in page share their color palette in `public/form-journal.css`. Check Hebrew labels, mixed-direction text, mobile layout, and dark mode when changing the UI.
- **API:** Add or extend a route in `server/routes/` and mount it in [the Hono app](./server/app.ts). Keep the single [Vercel entry point](./api/route.ts), so requests continue through origin checks, write limits, and central error handling. Follow the feature's validators and services. For personal records, authenticate the request and scope reads and writes to the authenticated user.
- **Contracts and storage:** Put schemas used by both client and server in `shared/`. When a stored shape changes, update the Drizzle definitions in `server/db/schema.ts` and `schema.sql` together; use an additive migration for existing databases. The root schema contains destructive bootstrap statements and is not an upgrade script.
- **Training flows:** Keep weekly scheduling, reusable plans, and logged workouts distinct. Previewing a scheduled date or starting its workout must not reschedule the plan.

## Running and verifying changes

Use Node.js 22 LTS and `npm`. Run only the checks relevant to the change:

| Task | Command | Notes |
| --- | --- | --- |
| Full local app | `npm run dev` | Vercel runtime at `localhost:3000`; use Development variables and an isolated Neon branch. |
| UI iteration | `npm run dev:web` | Vite at `localhost:5173`; it does not start the API. |
| Check TypeScript | `npm run type-check` | Checks both web and server projects. |
| Verify client bundle | `npm run build` | Builds the web client; does not deploy it. |
| Exercise integrated flows | `npm run qa:smoke` | Requires a running app. Creates a QA account and writes data; check `QA_BASE_URL` and the connected database first. Never point it at Production. |

Keep secrets server-side. `VITE_` variables are public client configuration. Do not commit `.env.local`, reuse Production credentials for demos, or run database setup merely to test a UI change.

## Agent skills

Vendored skills live in `.github/skills/` with their upstream license files. To update one, replace its whole folder from upstream and keep the folder name equal to the `name:` in its `SKILL.md`.

| Skills | Source (commit) | License |
| --- | --- | --- |
| `anti-ui-slop`, `premium-frontend-ui`, `webapp-testing`, `playwright-generate-test`, `playwright-explore-website` | [github/awesome-copilot](https://github.com/github/awesome-copilot) (`43a1165`) | MIT (`anti-ui-slop`: its own LICENSE) |
| `frontend-design` | [anthropics/skills](https://github.com/anthropics/skills) (`6e83444`) | Apache-2.0 |
| `vercel-react-view-transitions`, `vercel-react-best-practices` | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) (`5a37a63`) | MIT (declared in `SKILL.md`) |
| `capacitor-*` (react, plugins, platforms, app-upgrades, expert, app-development) | [capawesome-team/skills](https://github.com/capawesome-team/skills) (`e2b659c`) | MIT |

Skills give general advice; this file's rules take precedence. In particular:

- The app uses CSS and the native View Transitions API, not React's experimental `<ViewTransition>`. Do not start a view transition into the workout screen or while a modal dialog is open; WebKit crashes when snapshotting either state. Never let a screen suspend inside a transition: secondary screens load through `loadScreen()` in `App.tsx` before navigating, not `React.lazy`.
- Capacitor packages must stay on one major version (currently 8). Only Android is a native platform; an iOS platform needs macOS and Xcode.
- The Android app loads the deployed site (`server.url` in `capacitor.config.json`), so UI changes reach it on deploy, not on rebuild. `webDir` is `dist` and supplies only `offline.html`; run `npm run build` before `npx cap sync android`. Native plugins are guarded with `Capacitor.isNativePlatform()` and imported lazily.
- Browser-testing skills should use `npm run dev:web` with mocked `/api/*` responses, never Production data.

## Food journal development

- Run `npm run test:food` for food journal changes. `npm run catalog:import` validates the official Israeli resources without opening a database connection.
- For a local-only UI review, run `node scripts/demo-israel.mjs`. It serves the real food screen on loopback with Ministry data and a temporary in-memory journal. No login or production credentials are needed. Restarting clears demo meals.
- Never infer portions across foods or replace a missing preparation silently. Preserve saved nutrient snapshots and keep catalog codes separate from USDA IDs.
- Test broader catalog changes on a separate branch and an isolated Preview database before proposing a merge. Do not apply a migration, import production data, or deploy as part of a local demo.
