# Daybook: Architecture & Framework Guide

This document explains how Daybook is put together: the overall design, the conventions the code
follows, and the reasoning behind the main decisions. Read it before changing the code. For setup and
deployment, see the [README](../README.md); for what to do next, see [NEXT_STEPS.md](NEXT_STEPS.md).

---

## 1. What the system is

Daybook is a private online diary with a built-in expense tracker. Each user gets:

- one Markdown journal entry per calendar day, with a mood and tags;
- any number of expenses per day (amount, category, payment method, notes);
- summaries of spending by day, ISO week (Mon–Sun) and month, broken down by category;
- an archive calendar, full-text search and a monthly expense dashboard with a ledger.

It is a **single-page application backed by Supabase**. There is no custom application server.

---

## 2. System overview

```
┌──────────────────────────── Browser ────────────────────────────┐
│  Angular 22 SPA (static files from Vercel / Netlify / Render)   │
│                                                                 │
│  features/  ──►  core/data services  ──►  supabase-js client    │
│  (pages)         (queries, errors)        (publishable key +    │
│                                            user's JWT)          │
└───────────────────────────────┬─────────────────────────────────┘
                                │ HTTPS
┌───────────────────────────────▼──────────── Supabase ───────────┐
│  Auth (GoTrue)      sign-up / sign-in / reset / session refresh │
│  REST (PostgREST)   /rest/v1/entries, /rest/v1/expenses,        │
│                     /rest/v1/rpc/expense_summary                │
│  PostgreSQL         tables + Row Level Security + triggers      │
└─────────────────────────────────────────────────────────────────┘
```

### Key decision: no middle-tier API

The original brief suggested "API routes or serverless functions". They were deliberately left out:

| Concern | How it is handled without a middle tier |
| --- | --- |
| Authorization | Postgres **Row Level Security**: every query runs as the signed-in user; policies require `auth.uid() = user_id`. |
| Validation | `CHECK` constraints in the database (amount > 0, allowed categories, text length limits) plus client-side form validators. |
| Business logic | Database triggers (entry ↔ expense linking, `updated_at`) and a `SECURITY INVOKER` RPC for summaries. |
| Secrets | None in the browser. The publishable key grants nothing without a user session; the build refuses secret keys. |

A Node or serverless layer would re-implement the same checks, add a network hop and a second thing
to deploy and secure. If server-only work is ever needed (e.g. account deletion, scheduled emails), add
a **Supabase Edge Function** for that one task rather than proxying all traffic.

---

## 3. Technology stack

| Area | Choice | Version | Why |
| --- | --- | --- | --- |
| Framework | Angular (standalone, signals, zoneless) | 22.2 | Requested; modern signal-based reactivity, no zone.js overhead |
| Language | TypeScript (strict) | 6.0 | Strict by default in TS 6 |
| Styling | Tailwind CSS + `@tailwindcss/typography` | 4.3 / 0.5 | Utility-first, design tokens in CSS `@theme`, `prose` for Markdown |
| Icons | `lucide` data + `@lucide/angular` `LucideDynamicIcon` | 1.62 / 1.61 | Consistent icon set; registry keeps bundles small (see §7.3) |
| Font | Inter Variable via `@fontsource-variable/inter` | 5.3 | Self-hosted: no third-party font requests from a private app |
| Markdown | `marked` (GFM) + Angular sanitizer | 18.1 | Small, fast; sanitization by Angular's `[innerHTML]` |
| Backend | Supabase (`@supabase/supabase-js`) | 2.118 | Free tier with Postgres, Auth, REST and RLS |
| Unit tests | Vitest via `@angular/build:unit-test` | 5.0 | Angular 22 default runner |
| Build | `@angular/build:application` (esbuild) | 22.2 | Default Angular builder, lazy chunks per route |

---

## 4. Repository layout and layering

```
src/app/
├── core/        Pure logic + singleton services. Never imports from features/ or shared/ UI.
│   ├── auth/        AuthService (session signal), authGuard / guestGuard, safeRedirect
│   ├── data/        EntriesService, ExpensesService (all Supabase queries live here)
│   ├── ui/          ToastService, ConfirmService (state only; rendered by shared/ui hosts)
│   ├── utils/       date.ts, expense-math.ts, download.ts (pure functions, unit tested)
│   ├── catalog.ts   Moods, preset tags, categories, payment methods, currencies
│   ├── models.ts    Domain types (DiaryEntry, Expense, Mood, …)
│   ├── database.types.ts   Typed Supabase schema
│   ├── supabase.ts  SUPABASE injection token (the single client)
│   ├── errors.ts    AppError + toAppError() (maps Supabase errors to friendly text)
│   └── preferences-service.ts, title-strategy.ts, unsaved-changes-guard.ts
├── shared/      Reusable presentational pieces. May import core/, never features/.
│   ├── charts/          BreakdownBars, DailySpendChart
│   ├── expense-form/    ExpenseForm (create + edit)
│   ├── markdown-editor/ MarkdownEditor (ControlValueAccessor)
│   ├── ui/              Modal, ToastHost, ConfirmHost, Logo, FormAlert, PasswordField
│   ├── icons.ts         ICONS registry
│   ├── pipes.ts         money, isoDate, markdown
│   └── validators.ts    strongPassword, matchingFields, showError
└── features/    One folder per screen, lazy-loaded by the router.
    ├── auth/        AuthLayout, LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage
    ├── layout/      Shell (sidebar, mobile drawer, user menu)
    ├── journal/     JournalPage, EntryEditor, DayExpenses, ExpenseSummary
    ├── archive/     ArchivePage, MonthCalendar, EntryListItem
    ├── expenses/    ExpensesPage
    └── settings/    SettingsPage
```

**Dependency direction:** `features → shared → core`. Keeping `core/` free of UI makes it testable and
lets pages share one source of truth.

**Naming:** Angular 20+ style guide: files are kebab-case without `.component` suffixes
(`journal-page.ts` → `JournalPage`). Services use a `-service.ts` suffix (`entries-service.ts`).
Small components use inline templates; larger ones use a sibling `.html` file.

---

## 5. Data layer

### 5.1 Schema (PostgreSQL)

Defined in `supabase/migrations/20261027000000_initial_schema.sql`.

```
auth.users (Supabase)
   │ 1
   │
   ├──< entries                         ├──< expenses
   │     id, user_id, entry_date        │     id, user_id, expense_date, amount,
   │     title, content (Markdown)      │     category, payment_method, notes,
   │     mood, tags[]                   │     entry_id ──► entries.id (nullable)
   │     excerpt*, search*              │
   │     UNIQUE (user_id, entry_date)   │     INDEX (user_id, expense_date DESC)
   │                                    │
   *generated columns
```

| Object | Purpose |
| --- | --- |
| `entries_one_per_day` unique constraint | One entry per user per day; also the lookup index; target of `upsert` |
| `excerpt` generated column | First 280 chars, so lists never download full entries |
| `search` generated `tsvector` + GIN index | Full-text search (`simple` config, language-agnostic) |
| `link_expense_to_entry` trigger (BEFORE INSERT/UPDATE on expenses) | Always derives `entry_id` from `(user_id, expense_date)`; client-supplied values are ignored |
| `link_entry_expenses` trigger (AFTER INSERT / date change on entries) | Re-links that day's expenses when an entry is created |
| `set_updated_at` triggers | Maintains `updated_at` |
| `expense_summary(p_date)` RPC | Category totals for the day, ISO week and month containing `p_date`, in one call |

### 5.2 Row Level Security

- RLS is enabled on both tables.
- Four policies per table (`select`, `insert`, `update`, `delete`) for role `authenticated`, each requiring `(select auth.uid()) = user_id`. The `(select …)` wrapper makes Postgres evaluate it once per statement.
- `anon` has all table privileges revoked and cannot execute the RPC.
- `user_id` defaults to `auth.uid()`, so the client never sends it.

### 5.3 Client data access

All queries live in two services, `EntriesService` and `ExpensesService`. Components never call
Supabase directly.

| Pattern | Implementation |
| --- | --- |
| Typed queries | `createClient<Database>()` with `database.types.ts`; explicit column lists (never `*`) |
| One entry per day | `upsert(input, { onConflict: 'user_id,entry_date' })` |
| Errors | Every call does `if (error) throw toAppError(error)`, so UI code shows `error.message` safely |
| Large ranges | `listRange` / `exportAll` page through PostgREST's 1,000-row limit with stable ordering |
| Search | `textSearch('search', q, { type: 'websearch', config: 'simple' })` + `contains('tags', [tag])` + `count: 'exact'` |
| Cross-view refresh | Each service exposes a `revision` signal incremented after every write (see §6.3) |

---

## 6. Frontend architecture

### 6.1 Bootstrap

`app.config.ts` provides the router, a custom `TitleStrategy` ("Journal · Daybook"), the Lucide config,
and an **app initializer** that awaits `AuthService.init()`. The Supabase session (including tokens
arriving in a confirmation or reset link) is therefore restored *before* the first navigation, so
route guards always know who is signed in. Change detection is **zoneless** (Angular 22 default):
the UI updates when signals change or template events fire.

### 6.2 Routing

| Path | Component (lazy) | Guards | Notes |
| --- | --- | --- | --- |
| `/login` | LoginPage | guestGuard | Honors `?redirect=` (validated by `safeRedirect`) |
| `/register` | RegisterPage | guestGuard, signup flag | Hidden when `ALLOW_SIGNUP=false` |
| `/forgot-password` | ForgotPasswordPage | guestGuard | |
| `/reset-password` | ResetPasswordPage | none | Reached with a temporary recovery session |
| `/journal` | redirect | | Redirects to `/journal/<today>` |
| `/journal/:date` | JournalPage | authGuard, validDateGuard, **unsavedChangesGuard** | `:date` bound as a signal input |
| `/archive?month=YYYY-MM` | ArchivePage | authGuard | Month kept in the URL for back-button support |
| `/expenses?month=YYYY-MM` | ExpensesPage | authGuard | |
| `/settings` | SettingsPage | authGuard | |

Auth pages render inside `AuthLayout`; signed-in pages inside `Shell`. Both layouts are lazy too.
`withComponentInputBinding()` turns route and query params into component `input()` signals.

### 6.3 State and data fetching

The app uses **signals only**: no NgRx, no global store.

- **Server state** is loaded with Angular's `resource()`. Its `params` function reads the inputs it depends on, so a change re-runs the loader automatically:

  ```ts
  protected readonly list = resource({
    params: () => ({ date: this.date(), revision: this.expenses.revision() }),
    loader: ({ params }) => this.expenses.listByDate(params.date),
  });
  ```

- **Revision signals** tie views together. Adding an expense in `DayExpenses` bumps `ExpensesService.revision`, which re-runs the day list, the `ExpenseSummary` RPC and any open dashboard, with no event bus.
- **Derived state** uses `computed()`; for example breakdown rows, KPI values and the calendar grid.
- **Resetting state on navigation** uses `linkedSignal()`; for example the "expense being edited" resets when the day changes.
- **Session state** is a signal in `AuthService`, updated by Supabase's `onAuthStateChange` (sign-out in another tab propagates).
- `resource.value()` throws in the error state, so templates check `hasValue()` / `error()` first.

### 6.4 Entry editing lifecycle (EntryEditor)

1. `resource()` loads the entry for the route date; an effect copies it into the reactive form **and** into a `baseline` signal.
2. A `draft` signal mirrors `form.valueChanges`; `dirty = computed(() => draft ≠ baseline)`. Typing and then undoing is not "dirty".
3. Save (button or **Ctrl/Cmd+S**) upserts, then sets `baseline = what was sent`. Blank entries are never created.
4. `unsavedChangesGuard` (CanDeactivate) asks before leaving or switching day; `beforeunload` covers tab closing.
5. Deleting an entry keeps that day's expenses (the FK sets `entry_id` to null).

### 6.5 Forms

- Typed reactive forms via `NonNullableFormBuilder`.
- Custom controls implement `ControlValueAccessor`: **MarkdownEditor** (toolbar, shortcuts Ctrl+B/I/K, list continuation on Enter, Write/Preview tabs, word count) and **PasswordField** (show/hide).
- Errors appear after the user touches or edits a field. **ExpenseForm** is stricter (edited or submitted only), because it re-focuses the amount field after each quick add.
- `ExpenseForm` remembers the last payment method in `localStorage` for faster entry.

### 6.6 Global UI services

| Service | Rendered by | Notes |
| --- | --- | --- |
| `ToastService` | `ToastHost` (in `App`) | `aria-live` region; errors use `role="alert"`; auto-dismiss 4 s (7 s for errors) |
| `ConfirmService.confirm()` → `Promise<boolean>` | `ConfirmHost` (in `App`) | Uses `Modal`, built on native `<dialog>` (focus trap, Escape, top layer) |

---

## 7. Design system

### 7.1 Tokens (`src/styles.css` → `@theme`)

| Token group | Use |
| --- | --- |
| `navy-50 … navy-950` | Primary brand: sidebar, primary buttons, focus rings |
| `slate-*` (Tailwind) | Neutral surfaces, borders, text |
| `viz-100 … viz-550`, `viz-grid`, `viz-axis` | One sequential blue ramp for all charts |
| `mood-great … mood-stressed` | Diverging scale: blue = positive, gray = neutral, red = negative |
| `shadow-card`, `shadow-raised` | Subtle elevation for cards and overlays |
| `animate-fade-in`, `animate-slide-up` | Short entry transitions (disabled under `prefers-reduced-motion`) |

Reusable classes in `@layer components`: `.card`, `.card-header`, `.btn` (+ `-primary`, `-secondary`,
`-ghost`, `-danger`, `-sm`), `.btn-icon`, `.input`, `.select`, `.label`, `.field-error`, `.field-hint`,
`.chip`, `.badge`, `.skeleton`, `.page-title`, `.num` (tabular figures for columns).

### 7.2 Data visualisation rules

- **Breakdowns** (category, payment method): ranked horizontal bars in a single hue, labelled with value + share. Identity comes from the text label and icon, so no categorical colour palette is needed, and they stay readable for colour-blind users.
- **Spend per day**: column chart, single hue; today is the darker step. Each column is a button (click opens that day) with a hover/focus tooltip anchored above the bar.
- **Moods** always pair the colour with a distinct face icon and a text label; meaning never depends on colour alone.
- KPI tiles use proportional figures; table columns use tabular figures.

### 7.3 Icons

All icons are registered once in `shared/icons.ts` and rendered with `<svg [lucideIcon]="icons.x">`.
**Do not import per-icon components** (`LucideX`) from `@lucide/angular`: each ships its own compiled
template, and because that package is a single module they all land in the initial bundle (measured
at +180 kB raw). To add an icon, import its data from `lucide` and add one line to `ICONS`.

### 7.4 Layout and accessibility

- Responsive shell: fixed sidebar ≥ 1024 px, slide-in drawer below (Escape closes it).
- Components used as layout blocks declare `host: { class: 'block' }`. Custom elements are inline by default, and `space-y-*` margins would otherwise be ignored.
- Semantic landmarks, `aria-current` on navigation, `aria-pressed` toggles for mood/tags, labelled icon buttons, visible focus outlines, `role="tab"` for summary periods and editor mode.

---

## 8. Configuration and build pipeline

```
.env (local)  or  host env vars (CI)
        │
        ▼
scripts/set-env.mjs  ── validates ──►  src/environments/environment.ts  (git-ignored, typed by environment.model.ts)
        │  runs automatically: prestart, prebuild, pretest (--allow-missing)
        ▼
ng build  ──►  dist/online-diary/browser   (hashed JS/CSS, self-hosted fonts in media/)
```

`set-env.mjs` fails the build if `SUPABASE_URL` or the key is missing, if the URL isn't HTTPS
(localhost excepted), or if the key is a **secret/service_role** key.

Production build settings (`angular.json`):

- Budgets: initial bundle warning at 700 kB, error at 1.2 MB. The current initial bundle is about **598 kB raw / 143 kB compressed**; each page is a lazy chunk of roughly 2–31 kB.
- `inlineCritical: false`: Angular's critical-CSS inlining adds an inline `onload` handler that a strict CSP would block.

---

## 9. Security model

| Threat | Mitigation |
| --- | --- |
| Reading another user's data | RLS on every table; `anon` role fully revoked; RPC is `SECURITY INVOKER` |
| Forged ownership / links | `user_id` defaults to `auth.uid()` and is checked by policy; `entry_id` is recomputed by trigger |
| Leaked privileged key | Only the publishable key ships; build aborts on secret keys |
| XSS via Markdown | Angular `[innerHTML]` sanitizer + CSP `script-src 'self'` (no inline scripts in the build) |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` |
| Open redirect after login | `safeRedirect()` accepts same-origin paths only |
| Account enumeration | Identical response on password-reset requests |
| CSV formula injection | `toCsv()` prefixes cells starting with `= + - @` |
| Data in transit | HTTPS only; HSTS header; `upgrade-insecure-requests` |

Security headers are defined identically in `vercel.json`, `netlify.toml` and `render.yaml`.

---

## 10. Testing and verification

| Layer | What | Where |
| --- | --- | --- |
| Unit | 31 tests: dates (local time, ISO weeks, month grid), money sums, summary shaping, CSV escaping, validators, Markdown preview text, redirect guard, app shell | `src/**/*.spec.ts`, run with `npm test` |
| Database | 21 checks run in PGlite (WebAssembly Postgres) with Supabase-style `auth` stubs: two-user isolation, anon denial, triggers, upsert, search, RPC boundaries, constraints | Run during development; **not yet committed** (see NEXT_STEPS) |
| End-to-end | 14-step browser walkthrough in headless Edge against a mock Supabase API, with the production CSP enforced: login/redirect, CRUD, guard, search, charts, settings, mobile | Run during development; **not yet committed** |

Not yet verified: behavior against a **real** Supabase project (email links, token refresh, real
PostgREST). The first item in NEXT_STEPS is a smoke test for exactly that.

---

## 11. Common changes

| Task | Steps |
| --- | --- |
| Add a page | Create `features/<name>/<name>-page.ts`, add a lazy route in `app.routes.ts` with a `title`, add a nav item in `features/layout/shell.ts` |
| Add an expense category or payment method | New migration altering the `CHECK` constraint → update the union type in `core/models.ts` and `core/database.types.ts` → add the entry (label + icon) in `core/catalog.ts` |
| Change the schema | Add a new file in `supabase/migrations/` (never edit an applied one) → apply it → regenerate or update `database.types.ts` |
| Add an icon | Import it from `lucide` in `shared/icons.ts` and add an `ICONS` entry |
| Add an environment variable | Read it in `scripts/set-env.mjs`, add it to `environment.model.ts`, document it in `.env.example` and the README |
| Use a custom Supabase domain | Add it to `connect-src` in the CSP header of the host config files |
