-- Rich Plan database schema
-- Paste the whole file into Supabase → SQL Editor → Run. Safe to run once on a new project.
-- Every row belongs to one user (user_id), and Row Level Security only lets that user read or write it.

-- ---------- tables ----------
create table public.settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  monthly_budget integer not null default 39000 check (monthly_budget >= 0),
  quick_category_ids text[] not null default '{}',
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  updated_at timestamptz not null default now()
);

create table public.category_groups (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  short text not null,
  kind text not null check (kind in ('expense', 'saving')),
  sort integer not null default 0,
  primary key (user_id, id)
);

create table public.categories (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  group_id text not null,
  name text not null,
  budget_mode text not null default 'monthly' check (budget_mode in ('monthly', 'per_day')),
  budget_amount integer check (budget_amount >= 0),
  sort integer not null default 0,
  archived boolean not null default false,
  primary key (user_id, id),
  foreign key (user_id, group_id) references public.category_groups (user_id, id)
);

create table public.bills (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  category_id text not null,
  amount integer check (amount >= 0),
  cycle text not null check (cycle in ('monthly', 'bimonthly', 'quarterly', 'yearly')),
  months integer[] not null default '{}',
  day integer check (day between 1 and 31),
  amount_varies boolean not null default false,
  active boolean not null default true,
  start_period text not null,
  primary key (user_id, id),
  foreign key (user_id, category_id) references public.categories (user_id, id) on delete cascade
);

create table public.transactions (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  date date not null,
  amount integer not null check (amount >= 0),
  kind text not null check (kind in ('expense', 'deposit', 'withdraw')),
  category_id text not null,
  note text not null default '',
  bill_id text,
  period text,
  status text not null default 'confirmed' check (status in ('confirmed', 'estimated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, category_id) references public.categories (user_id, id)
);
create index transactions_user_date on public.transactions (user_id, date);

create table public.goals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  category_id text not null,
  target_amount integer check (target_amount >= 0),
  target_date text,
  initial_amount integer not null default 0,
  primary key (user_id, id),
  foreign key (user_id, category_id) references public.categories (user_id, id) on delete cascade
);

-- ---------- row level security: only your own rows ----------
do $$
declare t text;
begin
  foreach t in array array['settings', 'category_groups', 'categories', 'bills', 'transactions', 'goals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "own rows only" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t
    );
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    -- Live sync between phone and computer
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;

-- ---------- replace all of my data in one step (first import, restore from backup) ----------
create or replace function public.replace_all(payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  delete from public.transactions where user_id = uid;
  delete from public.goals where user_id = uid;
  delete from public.bills where user_id = uid;
  delete from public.categories where user_id = uid;
  delete from public.category_groups where user_id = uid;

  insert into public.category_groups (user_id, id, name, short, kind, sort)
  select uid, r.id, r.name, r.short, r.kind, r.sort
  from jsonb_populate_recordset(null::public.category_groups, payload -> 'category_groups') r;

  insert into public.categories (user_id, id, group_id, name, budget_mode, budget_amount, sort, archived)
  select uid, r.id, r.group_id, r.name, r.budget_mode, r.budget_amount, r.sort, r.archived
  from jsonb_populate_recordset(null::public.categories, payload -> 'categories') r;

  insert into public.bills (user_id, id, category_id, amount, cycle, months, day, amount_varies, active, start_period)
  select uid, r.id, r.category_id, r.amount, r.cycle, r.months, r.day, r.amount_varies, r.active, r.start_period
  from jsonb_populate_recordset(null::public.bills, payload -> 'bills') r;

  insert into public.goals (user_id, id, category_id, target_amount, target_date, initial_amount)
  select uid, r.id, r.category_id, r.target_amount, r.target_date, r.initial_amount
  from jsonb_populate_recordset(null::public.goals, payload -> 'goals') r;

  insert into public.transactions (user_id, id, date, amount, kind, category_id, note, bill_id, period, status, created_at, updated_at)
  select uid, r.id, r.date, r.amount, r.kind, r.category_id, r.note, r.bill_id, r.period, r.status, r.created_at, r.updated_at
  from jsonb_populate_recordset(null::public.transactions, payload -> 'transactions') r;

  insert into public.settings (user_id, monthly_budget, quick_category_ids, theme)
  select uid, r.monthly_budget, r.quick_category_ids, r.theme
  from jsonb_populate_record(null::public.settings, payload -> 'settings') r
  on conflict (user_id) do update
    set monthly_budget = excluded.monthly_budget,
        quick_category_ids = excluded.quick_category_ids,
        theme = excluded.theme,
        updated_at = now();
end;
$$;

revoke all on function public.replace_all(jsonb) from public, anon;
grant execute on function public.replace_all(jsonb) to authenticated;
