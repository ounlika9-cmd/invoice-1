-- Invoice KH — Supabase Cloud Sync & Phone Recovery Schema
-- Run this SQL once in Supabase Dashboard -> SQL Editor

create table if not exists public.merchant_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  phone text not null default '',
  business jsonb not null default '{}'::jsonb,
  template jsonb not null default '{}'::jsonb,
  products jsonb not null default '[]'::jsonb,
  customers jsonb not null default '[]'::jsonb,
  documents jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists merchant_workspaces_phone_idx
  on public.merchant_workspaces (phone);

-- Auto-update updated_at timestamp safely with empty search_path
create or replace function public.handle_merchant_workspace_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_merchant_workspaces_updated_at on public.merchant_workspaces;
create trigger set_merchant_workspaces_updated_at
  before update on public.merchant_workspaces
  for each row
  execute function public.handle_merchant_workspace_updated_at();

-- Strict Row-Level Security (RLS) so each phone user can only access their own invoices & templates
alter table public.merchant_workspaces enable row level security;
alter table public.merchant_workspaces force row level security;

revoke all on table public.merchant_workspaces from anon, public;
grant select, insert, update, delete on table public.merchant_workspaces to authenticated;

drop policy if exists "merchant_workspaces_select_own" on public.merchant_workspaces;
create policy "merchant_workspaces_select_own"
  on public.merchant_workspaces
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "merchant_workspaces_insert_own" on public.merchant_workspaces;
create policy "merchant_workspaces_insert_own"
  on public.merchant_workspaces
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "merchant_workspaces_update_own" on public.merchant_workspaces;
create policy "merchant_workspaces_update_own"
  on public.merchant_workspaces
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "merchant_workspaces_delete_own" on public.merchant_workspaces;
create policy "merchant_workspaces_delete_own"
  on public.merchant_workspaces
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
