# Daybook: Online Diary & Expense Tracker

A private, single-user-per-account web app for daily journaling and expense tracking.

- **Journal**: one Markdown entry per day with a formatting toolbar, live preview, mood and tags.
- **Expenses**: log spending against any day (amount, category, payment method, notes).
- **Summary**: daily, weekly (Mon–Sun) and monthly totals by category on every journal page.
- **Archive**: month calendar showing mood and spend per day, plus full-text search across all entries.
- **Expenses dashboard**: KPIs, spend-per-day chart, category and payment-method breakdowns, filterable ledger, CSV export.
- **Account**: email/password auth, password reset, currency preference, JSON export of all data.

| Layer | Technology |
| --- | --- |
| Frontend | Angular 22 (standalone components, signals, zoneless), Tailwind CSS 4, Lucide icons |
| Backend | Supabase: PostgreSQL, auto-generated REST API, Auth, Row Level Security |
| Hosting | Any static host: Vercel, Netlify or Render (all have free tiers) |

**Documentation:** [Architecture & framework guide](docs/ARCHITECTURE.md) · [Next steps & go-live checklist](docs/NEXT_STEPS.md)

---

## 1. Architecture

```
Browser (Angular SPA)
  │  supabase-js, publishable key + the signed-in user's JWT
  ▼
Supabase
  ├─ Auth (GoTrue) ............ sign-up, sign-in, password reset, sessions
  ├─ REST API (PostgREST) ..... CRUD on `entries` and `expenses`, RPC `expense_summary`
  └─ PostgreSQL ............... Row Level Security: every query is limited to auth.uid()
```

**Why there is no separate API server.** Supabase generates a REST API directly from the schema.
Authorization is enforced *inside the database* by Row Level Security policies. Every request runs as
the signed-in user, and Postgres returns only rows where `user_id = auth.uid()`. A Node/serverless layer
in between would duplicate those checks and add latency and cost without adding security. The browser
only ever holds the **publishable** key, which grants nothing without a valid user session.

Server-side logic that benefits from running in the database lives there:

- `expense_summary(p_date)`: day/week/month category totals in one round trip (`SECURITY INVOKER`, so RLS applies).
- Triggers keep `expenses.entry_id` linked to the same day's entry and maintain `updated_at`.
- Generated columns provide a short `excerpt` for list views and a `tsvector` for full-text search.

---

## 2. Project structure

```
.
├── supabase/migrations/
│   └── 20261027000000_initial_schema.sql   # tables, RLS policies, triggers, RPC
├── scripts/set-env.mjs                     # writes src/environments/environment.ts from env vars
├── src/
│   ├── index.html
│   ├── styles.css                          # Tailwind theme tokens + component classes
│   ├── environments/
│   │   ├── environment.model.ts            # typed config shape (committed)
│   │   └── environment.ts                  # GENERATED, git-ignored
│   └── app/
│       ├── app.ts / app.config.ts / app.routes.ts
│       ├── core/                           # framework-agnostic logic & services
│       │   ├── auth/                       # AuthService, guards, safe redirects
│       │   ├── data/                       # EntriesService, ExpensesService (Supabase queries)
│       │   ├── ui/                         # ToastService, ConfirmService
│       │   ├── utils/                      # date math, expense math, CSV/download (unit tested)
│       │   ├── catalog.ts                  # moods, tags, categories, payment methods
│       │   ├── database.types.ts           # typed schema for supabase-js
│       │   ├── models.ts, errors.ts, supabase.ts, preferences-service.ts
│       │   └── title-strategy.ts, unsaved-changes-guard.ts
│       ├── features/
│       │   ├── auth/                       # login, register, forgot/reset password, layout
│       │   ├── layout/                     # app shell: sidebar + mobile drawer
│       │   ├── journal/                    # day page: entry editor, day expenses, summary
│       │   ├── archive/                    # month calendar, entry list, search
│       │   ├── expenses/                   # dashboard + ledger
│       │   └── settings/                   # profile, currency, password, export
│       └── shared/
│           ├── charts/                     # breakdown bars, daily spend column chart
│           ├── expense-form/               # create/edit expense form
│           ├── markdown-editor/            # textarea + toolbar + preview (ControlValueAccessor)
│           ├── ui/                         # modal, toasts, confirm dialog, logo, form helpers
│           ├── icons.ts                    # Lucide icon registry
│           ├── pipes.ts                    # money, isoDate, markdown
│           └── validators.ts
├── vercel.json / netlify.toml / render.yaml  # hosting config: SPA rewrites + security headers
└── .env.example
```

---

## 3. Database schema

Full DDL: [`supabase/migrations/20261027000000_initial_schema.sql`](supabase/migrations/20261027000000_initial_schema.sql).

### `entries`: one row per user per day

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | `gen_random_uuid()` |
| `user_id` | `uuid` → `auth.users` | defaults to `auth.uid()`, cascade delete |
| `entry_date` | `date` | **unique with `user_id`** (one entry per day) |
| `title` | `text` | ≤ 200 chars |
| `content` | `text` | Markdown, ≤ 100,000 chars |
| `mood` | `text` | `great` · `good` · `okay` · `low` · `stressed` · `null` |
| `tags` | `text[]` | ≤ 20 tags, GIN-indexed |
| `excerpt` | `text` | generated: first 280 chars of `content` |
| `search` | `tsvector` | generated from title + content, GIN-indexed |
| `created_at`, `updated_at` | `timestamptz` | `updated_at` maintained by trigger |

### `expenses`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `user_id` | `uuid` → `auth.users` | defaults to `auth.uid()`, cascade delete |
| `entry_id` | `uuid` → `entries` | maintained by triggers; `null` if no entry that day; set null on entry delete |
| `expense_date` | `date` | indexed with `user_id` |
| `amount` | `numeric(12,2)` | `> 0` |
| `category` | `text` | `food` `groceries` `transport` `utilities` `housing` `health` `entertainment` `shopping` `education` `travel` `other` |
| `payment_method` | `text` | `cash` `debit_card` `credit_card` `upi` `bank_transfer` `wallet` `other` |
| `notes` | `text` | ≤ 500 chars |
| `created_at`, `updated_at` | `timestamptz` | |

**Row Level Security** is enabled on both tables with separate `select` / `insert` / `update` / `delete`
policies for the `authenticated` role, all requiring `auth.uid() = user_id`. The `anon` role has no
table access and cannot call the RPC.

> To add a category or payment method, update the `CHECK` constraint (new migration) **and**
> `src/app/core/catalog.ts`.

---

## 4. Supabase setup (free tier)

1. **Create a project** at [supabase.com](https://supabase.com) → *New project*. Choose a region near you and save the database password somewhere safe.
2. **Create the schema.** Open *SQL Editor* → *New query*, paste the contents of
   `supabase/migrations/20261027000000_initial_schema.sql` and click **Run**.
   (Or with the CLI: `npx supabase link --project-ref <ref>` then `npx supabase db push`.)
3. **Copy your API credentials** from *Project Settings*:
   - *Data API* → **Project URL** → `SUPABASE_URL`
   - *API Keys* → **Publishable key** (`sb_publishable_…`) → `SUPABASE_PUBLISHABLE_KEY`
     (the legacy `anon` key also works). **Never** use the secret / `service_role` key: the build refuses it.
4. **Configure authentication** under *Authentication*:
   - *URL Configuration* → **Site URL**: your production URL (e.g. `https://daybook.vercel.app`).
     **Redirect URLs**: add `https://<your-domain>/**` and `http://localhost:4200/**`.
     Confirmation and password-reset links only work for URLs listed here.
   - *Sign In / Providers* → *Email*: keep **Confirm email** on. Set the minimum password length to **8**.
   - **After you have created your own account**, turn off **Allow new users to sign up** and set
     `ALLOW_SIGNUP=false` so the register screen is hidden. Your diary is then closed to everyone else.
   - For real use, configure **custom SMTP** (*Authentication → Emails → SMTP settings*). Supabase's built-in
     mailer is heavily rate-limited and meant for testing only.

> Free-tier projects pause after about a week without activity. Open the dashboard and click *Restore* if that happens.

---

## 5. Local development

Requirements: Node.js 22.22+ or 24.15+ (see `.nvmrc`), npm.

```bash
npm install
cp .env.example .env        # then fill in SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY
npm start                   # http://localhost:4200
```

| Command | What it does |
| --- | --- |
| `npm start` | Generates the environment file and starts the dev server |
| `npm run build` | Production build to `dist/online-diary/browser` |
| `npm test` | Unit tests (Vitest) |
| `npm run config` | Only regenerate `src/environments/environment.ts` |

### Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `SUPABASE_URL` | yes | | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | yes | | Publishable key (or legacy `SUPABASE_ANON_KEY`) |
| `ALLOW_SIGNUP` | no | `true` | `false` hides the *Create account* screen |
| `DEFAULT_CURRENCY` | no | `USD` | ISO 4217 code used until a user picks one in Settings |
| `APP_NAME` | no | `Daybook` | Product name in the UI and tab title |

Angular has no runtime `.env` support, so `scripts/set-env.mjs` reads `.env` (locally) or the host's
environment variables (in CI) and writes a typed `environment.ts` before every start, build and test.
These values are public by design: they ship to the browser.

---

## 6. Deployment

All three hosts below serve the static build, rewrite unknown paths to `index.html` for client-side
routing, and send security headers (CSP, HSTS, `X-Frame-Options`, etc.). The configuration is already
committed. Push the project to a GitHub/GitLab repository first:

```bash
git init && git add . && git commit -m "Initial commit"
git remote add origin https://github.com/<you>/daybook.git
git push -u origin main
```

### Option A: Vercel (`vercel.json`)

1. [vercel.com](https://vercel.com) → *Add New… → Project* → import the repository.
2. Framework preset: **Other** (build settings come from `vercel.json`).
3. *Environment Variables*: add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (optionally `ALLOW_SIGNUP`, `DEFAULT_CURRENCY`).
4. **Deploy**. Then copy the production URL into Supabase *Site URL* and *Redirect URLs* (step 4 above).

### Option B: Netlify (`netlify.toml`)

1. [app.netlify.com](https://app.netlify.com) → *Add new site → Import an existing project* → pick the repository.
2. Build command and publish directory are read from `netlify.toml` (`npm run build`, `dist/online-diary/browser`).
3. *Site configuration → Environment variables*: add the same variables, then *Deploys → Trigger deploy*.
4. Add the Netlify URL to Supabase *Site URL* / *Redirect URLs*.

### Option C: Render (`render.yaml`)

1. [dashboard.render.com](https://dashboard.render.com) → *New → Blueprint* → select the repository.
2. Render creates a **Static Site** from `render.yaml` and prompts for `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
3. After the first deploy, add the `onrender.com` URL to Supabase *Site URL* / *Redirect URLs*.

Every push to `main` redeploys automatically on all three hosts. After changing an environment
variable, trigger a new deploy, because the values are baked in at build time.

### Custom domains

If you use a custom domain **for Supabase** (not the default `*.supabase.co`), add it to the
`connect-src` directive of the `Content-Security-Policy` header in your host's config file.

---

## 7. Security notes

- **Data isolation** is enforced by Postgres RLS, not by the UI. Even a modified client can only read and write its own rows.
- **Keys**: only the publishable key is shipped. `set-env.mjs` aborts the build if a secret / `service_role` key is supplied.
- **XSS**: Markdown is rendered with `marked` and bound through Angular's `[innerHTML]` sanitizer, which strips scripts, event handlers and unsafe URLs. The CSP (`script-src 'self'`) blocks inline scripts as a second layer. Critical-CSS inlining is disabled in `angular.json` so the CSP can stay strict.
- **Open redirects**: `?redirect=` after sign-in only accepts same-origin paths.
- **Account enumeration**: the password-reset screen shows the same message whether or not an email is registered.
- **CSV export** neutralises cells starting with `= + - @` to prevent spreadsheet formula injection.
- **Sessions** are stored by supabase-js in `localStorage` and refreshed automatically; signing out in one tab signs out all tabs.

---

## 8. Testing

```bash
npm test
```

Unit tests cover date math (local-time handling, ISO weeks, month grids), money summation without
float drift, summary shaping, CSV escaping, password validators, Markdown-to-preview text and the
redirect guard.

The schema can be checked against any Postgres 15+ with the Supabase `auth` schema. Before release
it was run in PGlite against tests for RLS isolation between two users, anonymous access denial,
the entry/expense linking triggers, upserts, full-text search and the summary RPC's week/month boundaries.

---

## 9. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `npm start` exits with *Missing or invalid configuration* | Create `.env` from `.env.example` and fill in both Supabase values. |
| Confirmation / reset email link opens the wrong site or shows "invalid link" | Add your URL to Supabase *Authentication → URL Configuration → Redirect URLs*. |
| "Too many emails requested" | Built-in Supabase mailer limit; wait, or configure custom SMTP. |
| Data never loads in production, console shows CSP `connect-src` errors | You use a custom Supabase domain; add it to the CSP header. |
| `permission denied for table entries` | The migration didn't run fully, or you're signed out. Re-run the SQL file in a fresh project. |
| 404 on page refresh | The host isn't using the committed config file; make sure the SPA rewrite is active. |
