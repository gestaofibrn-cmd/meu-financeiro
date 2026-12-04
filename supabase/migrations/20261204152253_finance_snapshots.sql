create table public.finance_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);

comment on table public.finance_snapshots is
  'Private cloud snapshot for Meu Financeiro. Contains one authenticated user’s finance records.';

alter table public.finance_snapshots enable row level security;
alter table public.finance_snapshots replica identity full;

create policy owner_only
  on public.finance_snapshots
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.finance_snapshots to authenticated;
alter publication supabase_realtime add table public.finance_snapshots;
