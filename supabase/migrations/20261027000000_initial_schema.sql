-- =============================================================================
-- Daybook: Online Diary & Expense Tracker
-- Initial schema for Supabase (PostgreSQL 15+)
--
-- Apply with either:
--   * Supabase Dashboard > SQL Editor > paste this file > Run
--   * Supabase CLI: `supabase link --project-ref <ref>` then `supabase db push`
--
-- Security model: every row belongs to exactly one auth user (user_id) and
-- Row Level Security guarantees a signed-in user can only see and change their
-- own rows. The browser talks to the auto-generated REST API with the
-- publishable key; it never holds a key that can bypass these policies.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Shared helpers
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Diary entries: one entry per user per calendar day
-- -----------------------------------------------------------------------------

create table public.entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date  date not null,
  title       text not null default '' check (char_length(title) <= 200),
  content     text not null default '' check (char_length(content) <= 100000),
  mood        text check (mood in ('great', 'good', 'okay', 'low', 'stressed')),
  tags        text[] not null default '{}' check (cardinality(tags) <= 20),
  -- Short plain preview for list views, so archive pages never download full entries.
  excerpt     text generated always as (left(content, 280)) stored,
  -- Full-text search over title + body ('simple' config: language-agnostic, no stemming).
  search      tsvector generated always as (
                to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(content, ''))
              ) stored,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint entries_one_per_day unique (user_id, entry_date)
);

comment on table public.entries is 'Daily journal entries (Markdown), one per user per day.';

-- The unique constraint above doubles as the (user_id, entry_date) lookup index.
create index entries_search_idx on public.entries using gin (search);
create index entries_tags_idx on public.entries using gin (tags);

create trigger entries_set_updated_at
  before update on public.entries
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Expenses: tied to a calendar date, and linked to that day's entry if one exists
-- -----------------------------------------------------------------------------
-- Keep the category / payment_method lists in sync with src/app/core/catalog.ts.

create table public.expenses (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_id        uuid references public.entries (id) on delete set null,
  expense_date    date not null,
  amount          numeric(12, 2) not null check (amount > 0),
  category        text not null check (category in (
                    'food', 'groceries', 'transport', 'utilities', 'housing', 'health',
                    'entertainment', 'shopping', 'education', 'travel', 'other'
                  )),
  payment_method  text not null check (payment_method in (
                    'cash', 'debit_card', 'credit_card', 'upi', 'bank_transfer', 'wallet', 'other'
                  )),
  notes           text check (char_length(notes) <= 500),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.expenses is 'Expenses logged against a calendar day; entry_id is maintained by triggers.';

create index expenses_user_date_idx on public.expenses (user_id, expense_date desc);
create index expenses_entry_idx on public.expenses (entry_id);

create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

-- entry_id is always derived from (user_id, expense_date), so a client can never
-- point an expense at another user's entry, and links stay correct after edits.
create or replace function public.link_expense_to_entry()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select e.id
    into new.entry_id
    from public.entries e
   where e.user_id = new.user_id
     and e.entry_date = new.expense_date;
  return new;
end;
$$;

create trigger expenses_link_entry
  before insert or update on public.expenses
  for each row execute function public.link_expense_to_entry();

-- When an entry is created (or its date changes), re-link that day's expenses.
-- The no-op update fires expenses_link_entry, which recomputes entry_id.
create or replace function public.link_entry_expenses()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.expenses x
     set entry_id = x.entry_id
   where x.user_id = new.user_id
     and (x.expense_date = new.entry_date or x.entry_id = new.id);
  return null;
end;
$$;

create trigger entries_link_expenses
  after insert or update of entry_date on public.entries
  for each row execute function public.link_entry_expenses();

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
-- `(select auth.uid())` is evaluated once per statement instead of once per row.

alter table public.entries enable row level security;
alter table public.expenses enable row level security;

create policy "Users can read their own entries"
  on public.entries for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own entries"
  on public.entries for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own entries"
  on public.entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own entries"
  on public.entries for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own expenses"
  on public.expenses for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own expenses"
  on public.expenses for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own expenses"
  on public.expenses for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own expenses"
  on public.expenses for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Defense in depth: signed-out visitors (anon role) get no table access at all.
revoke all on table public.entries from anon;
revoke all on table public.expenses from anon;

-- -----------------------------------------------------------------------------
-- RPC: expense totals by category for the day, ISO week (Mon-Sun) and month
-- containing p_date. Called from the app as supabase.rpc('expense_summary').
-- SECURITY INVOKER: runs with the caller's rights, so RLS still applies.
-- -----------------------------------------------------------------------------

create or replace function public.expense_summary(p_date date)
returns table (period text, category text, total numeric, txn_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with bounds (period, from_date, to_date) as (
    values
      ('day',   p_date, p_date),
      ('week',  date_trunc('week', p_date::timestamp)::date,
                (date_trunc('week', p_date::timestamp) + interval '6 days')::date),
      ('month', date_trunc('month', p_date::timestamp)::date,
                (date_trunc('month', p_date::timestamp) + interval '1 month' - interval '1 day')::date)
  )
  select b.period, x.category, sum(x.amount) as total, count(*) as txn_count
    from bounds b
    join public.expenses x
      on x.expense_date between b.from_date and b.to_date
   where x.user_id = (select auth.uid())
   group by b.period, x.category
   order by b.period, total desc;
$$;

revoke execute on function public.expense_summary(date) from public, anon;
grant execute on function public.expense_summary(date) to authenticated;

-- Trigger functions are not meant to be called directly.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.link_expense_to_entry() from public, anon, authenticated;
revoke execute on function public.link_entry_expenses() from public, anon, authenticated;
