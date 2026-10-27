# Daybook: Next Steps

Where the project stands, what must happen before it goes live, and what to build next.
Architecture details are in [ARCHITECTURE.md](ARCHITECTURE.md); setup commands are in the [README](../README.md).

---

## 1. Current status

| Area | Status |
| --- | --- |
| Application code (journal, expenses, archive, settings, auth) | ✅ Complete |
| Database schema, RLS, triggers, summary RPC | ✅ Complete; verified on local Postgres (PGlite) |
| Unit tests | ✅ 31 passing (`npm test`) |
| Browser walkthrough (14 flows, production CSP) | ✅ Passing against a mock Supabase API |
| Hosting config (Vercel / Netlify / Render) | ✅ Written; not yet deployed |
| Real Supabase project | ⏳ **Not created yet**: nothing has run against real Supabase |
| Production deployment | ⏳ Not done |

---

## 2. Go-live checklist (do these in order)

### Supabase

- [ ] Create a free project at [supabase.com](https://supabase.com). Note the region and database password.
- [ ] *SQL Editor* → run `supabase/migrations/20261027000000_initial_schema.sql`. It should finish with no errors.
- [ ] *Table Editor*: confirm `entries` and `expenses` both show **RLS enabled**.
- [ ] *Project Settings → API Keys*: copy the **Publishable key**. Do **not** copy the secret key.
- [ ] *Authentication → Sign In / Providers → Email*: keep **Confirm email** on; set minimum password length to **8**.
- [ ] *Authentication → URL Configuration*: add `http://localhost:4200/**` to Redirect URLs (production URL comes later).
- [ ] *Authentication → Emails → SMTP settings*: configure a real SMTP provider. The built-in mailer only sends a few emails per hour and is meant for testing.

### Local run

- [ ] `cp .env.example .env` and fill in `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
- [ ] `npm install` then `npm start` → open http://localhost:4200.
- [ ] Run the **smoke test** in §3 locally.

### Deploy

- [ ] Push the repository to GitHub/GitLab.
- [ ] Import it on Vercel, Netlify or Render (README §6) and set the same environment variables.
- [ ] In Supabase *URL Configuration*: set **Site URL** to the production URL and add `https://<your-domain>/**` to Redirect URLs.
- [ ] Run the smoke test again on the production URL.

### Lock down

- [ ] Create your own account, then turn off **Allow new users to sign up** in Supabase.
- [ ] Set `ALLOW_SIGNUP=false` on the host and redeploy (hides the register screen).
- [ ] Optional: custom domain. If Supabase also gets a custom domain, add it to `connect-src` in the CSP header.

---

## 3. Smoke test against real Supabase

Everything here was exercised against a mock during development; these checks confirm the real
services behave the same.

- [ ] **Sign-up**: register → confirmation email arrives → link opens the app signed in at `/journal`.
- [ ] **Sign-in**: wrong password shows "Incorrect email or password."; correct password works.
- [ ] **Password reset**: *Forgot password* → email → link opens `/reset-password` → new password works.
- [ ] **Journal**: write an entry with mood + tags → **Ctrl+S** → reload the page → content persists.
- [ ] **Expenses**: add two expenses on today's journal page → day total, *Spending summary* (day/week/month) update.
- [ ] **Entry link**: in *Table Editor → expenses*, today's rows have `entry_id` set.
- [ ] **Archive**: calendar shows the mood icon and spend for today; search finds a word from the entry.
- [ ] **Expenses page**: KPIs, chart and ledger match; **Export CSV** opens correctly in a spreadsheet.
- [ ] **Settings**: change currency → amounts re-render; **Export data** downloads JSON.
- [ ] **Isolation**: sign up a second test account → it sees **no** data from the first. Delete the test account afterwards in *Authentication → Users*.
- [ ] **Session**: leave the app open over an hour → it keeps working (token refresh); sign out in one tab → the other tab returns to login.
- [ ] **Headers**: in browser dev tools, the console shows no CSP violations; *Network* shows the `Content-Security-Policy` header.

---

## 4. Recommended next work

### Priority 1: engineering hardening

| Item | Why | Notes |
| --- | --- | --- |
| **CI pipeline** (GitHub Actions: `npm ci`, `npm test`, `npm run build`) | Catch breakage before deploy | Use placeholder env vars for the build step |
| **Commit the end-to-end tests** | The 14-step browser walkthrough and 21 database checks exist only from development | Port to `@playwright/test`; run against local Supabase (`npx supabase start`, needs Docker) instead of a mock |
| **Linting** (`ng add angular-eslint`) | Consistent code, catch template mistakes | Not set up yet |
| **Generated DB types** | `database.types.ts` is hand-written | `npx supabase gen types typescript --project-id <ref>`; keep the narrower union types |
| **Backups routine** | A diary is irreplaceable | Check your plan's backup policy in the Supabase dashboard; also export regularly (*Settings → Export data*, or `npx supabase db dump`) |
| **Error monitoring** (e.g. Sentry) | See production errors | Add its domain to the CSP `connect-src` |

### Priority 2: product features

| Feature | Approach |
| --- | --- |
| Monthly budgets per category with warnings | New `budgets` table (RLS), progress meters on the Expenses page |
| Recurring expenses (rent, subscriptions) | `recurring_expenses` table + Supabase scheduled function (pg_cron) to insert rows |
| Income tracking / net balance | Add `kind` (`expense`/`income`) or an `incomes` table |
| Receipt photos | Supabase Storage bucket with per-user RLS policies; update CSP `img-src` if needed |
| Two-factor authentication | Supabase Auth TOTP MFA (`supabase.auth.mfa.*`) on the Settings page |
| Account deletion | Edge Function that verifies the caller's JWT and calls `auth.admin.deleteUser` (needs the secret key, so it must run server-side) |
| Autosave drafts | Debounced save, or a local draft in `localStorage` restored on reload |
| Dark mode | Add dark tokens to `@theme` and a toggle; chart colours need their own dark steps |
| Offline / installable app | `ng add @angular/pwa`; plan conflict handling before allowing offline writes |
| Writing reminders | Scheduled Edge Function + email |

---

## 5. Known limitations

- **One entry per day** by design (unique constraint). Multiple entries per day would need a schema change and a list UI on the journal page.
- **Currency is display-only.** Amounts are stored as numbers without a currency code; changing currency relabels existing amounts and doesn't convert them. Multi-currency support needs a `currency` column per expense.
- **Dates are local calendar dates** chosen in the browser. Travelling across time zones does not shift past entries, but "today" follows the device clock.
- **Search** uses Postgres' `simple` configuration: exact words, no stemming ("run" won't match "running"). Prefix search or a language-specific config are possible upgrades.
- **Markdown task lists** render as plain bullets (Angular's sanitizer removes checkbox inputs).
- **Toasts** don't pause on hover.
- **Free tier**: Supabase pauses inactive projects after about a week. Restore from the dashboard.

---

## 6. Maintenance notes

- **Dependencies**: update Angular with `npx ng update @angular/core @angular/cli`; run `npm test` and a build afterwards.
- **Icons**: use `@lucide/angular` + `lucide`. The older `lucide-angular` package doesn't support Angular 22. Never import per-icon components (see ARCHITECTURE §7.3).
- **npm 11 install-script warnings** (`esbuild`, `lmdb`, `msgpackr-extract`) appear on install. Builds work regardless; if a fresh machine fails to build, run `npm install-scripts approve esbuild`.
- **Schema changes**: always add a new migration file. Keep `core/catalog.ts`, `core/models.ts` and `database.types.ts` in sync with `CHECK` constraints.
- **Environment changes** on the host require a redeploy: values are baked in at build time.
