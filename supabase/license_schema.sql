-- ============================================================================
-- Invoice KH — 1-Code = 1-Device License System + Secure Admin RPCs
-- Paste & Run this SQL ONCE in Supabase Dashboard -> SQL Editor
-- Default Admin Password: Change 'InvoiceKH@2026' below before running (or change inside Admin Panel!)
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- 1. Private schema for Admin password hash (NEVER exposed to PostgREST / anon!)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.admin_settings (
  id integer primary key check (id = 1),
  pin_hash text not null,
  updated_at timestamptz not null default now()
);

revoke all on table private.admin_settings from public, anon, authenticated;

-- Seed initial Admin password hash (default: InvoiceKH@2026) only if not set yet
insert into private.admin_settings (id, pin_hash)
values (1, extensions.crypt('InvoiceKH@2026', extensions.gen_salt('bf')))
on conflict (id) do nothing;

-- 2. License Keys Table (strictly locked down — zero direct anon/authenticated table access!)
create table if not exists public.license_keys (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  customer_name text not null default '',
  customer_phone text not null default '',
  plan_type text not null default 'lifetime' check (plan_type in ('30d', '1y', 'lifetime')),
  expires_at timestamptz,
  bound_device_id text,
  device_label text not null default '',
  status text not null default 'active' check (status in ('active', 'revoked')),
  notes text not null default '',
  activated_at timestamptz,
  last_verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists license_keys_code_idx on public.license_keys (code);
create index if not exists license_keys_device_idx on public.license_keys (bound_device_id);
create index if not exists license_keys_status_idx on public.license_keys (status);

alter table public.license_keys enable row level security;
alter table public.license_keys force row level security;

-- Revoke ALL direct table access so nobody can dump license keys via public API
revoke all on table public.license_keys from public, anon, authenticated;

-- Internal helper to verify Admin password securely in private schema
create or replace function private.verify_admin_pin(p_pin text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.admin_settings
    where id = 1
      and pin_hash = extensions.crypt(coalesce(p_pin, ''), pin_hash)
  );
$$;

revoke all on function private.verify_admin_pin(text) from public, anon, authenticated;

-- ============================================================================
-- 3. BUYER RPCs (1 Code = 1 Device atomic activation + background verification)
-- ============================================================================

create or replace function public.activate_license(
  p_code text,
  p_device_id text,
  p_device_label text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean_code text := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  v_clean_device text := trim(coalesce(p_device_id, ''));
  v_row public.license_keys%rowtype;
begin
  if length(v_clean_code) < 4 or length(v_clean_device) < 8 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_input');
  end if;

  -- Row-level lock prevents two devices from claiming the same code at the exact same instant
  select * into v_row
  from public.license_keys
  where upper(regexp_replace(code, '\s+', '', 'g')) = v_clean_code
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'invalid_code');
  end if;

  if v_row.status <> 'active' then
    return jsonb_build_object('ok', false, 'reason', 'revoked');
  end if;

  if v_row.expires_at is not null and v_row.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', 'expired', 'expires_at', v_row.expires_at);
  end if;

  -- First-time activation: permanently bind to this single device
  if v_row.bound_device_id is null or v_row.bound_device_id = '' then
    update public.license_keys
    set
      bound_device_id = v_clean_device,
      device_label = left(coalesce(p_device_label, ''), 120),
      activated_at = now(),
      last_verified_at = now()
    where id = v_row.id
    returning * into v_row;

    return jsonb_build_object(
      'ok', true,
      'code', v_row.code,
      'customer_name', v_row.customer_name,
      'plan_type', v_row.plan_type,
      'expires_at', v_row.expires_at,
      'activated_at', v_row.activated_at
    );
  end if;

  -- Re-activation on the SAME device
  if v_row.bound_device_id = v_clean_device then
    update public.license_keys
    set
      last_verified_at = now(),
      device_label = case
        when coalesce(p_device_label, '') <> '' then left(p_device_label, 120)
        else device_label
      end
    where id = v_row.id;

    return jsonb_build_object(
      'ok', true,
      'code', v_row.code,
      'customer_name', v_row.customer_name,
      'plan_type', v_row.plan_type,
      'expires_at', v_row.expires_at,
      'activated_at', v_row.activated_at
    );
  end if;

  -- Shared to another phone -> BLOCKED!
  return jsonb_build_object('ok', false, 'reason', 'device_mismatch');
end;
$$;

create or replace function public.verify_license(
  p_code text,
  p_device_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean_code text := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  v_clean_device text := trim(coalesce(p_device_id, ''));
  v_row public.license_keys%rowtype;
begin
  select * into v_row
  from public.license_keys
  where upper(regexp_replace(code, '\s+', '', 'g')) = v_clean_code;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'invalid_code');
  end if;

  if v_row.status <> 'active' then
    return jsonb_build_object('ok', false, 'reason', 'revoked');
  end if;

  if v_row.expires_at is not null and v_row.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', 'expired', 'expires_at', v_row.expires_at);
  end if;

  if v_row.bound_device_id is null or v_row.bound_device_id <> v_clean_device then
    return jsonb_build_object('ok', false, 'reason', 'device_mismatch');
  end if;

  update public.license_keys
  set last_verified_at = now()
  where id = v_row.id;

  return jsonb_build_object(
    'ok', true,
    'code', v_row.code,
    'customer_name', v_row.customer_name,
    'plan_type', v_row.plan_type,
    'expires_at', v_row.expires_at,
    'activated_at', v_row.activated_at
  );
end;
$$;

-- ============================================================================
-- 4. ADMIN RPCs (Protected by server-side bcrypt password check)
-- ============================================================================

create or replace function public.admin_list_licenses(p_admin_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.verify_admin_pin(p_admin_pin) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  return jsonb_build_object(
    'ok', true,
    'licenses', coalesce(
      (select jsonb_agg(row_to_json(t) order by t.created_at desc) from public.license_keys t),
      '[]'::jsonb
    )
  );
end;
$$;

create or replace function public.admin_create_license(
  p_admin_pin text,
  p_code text,
  p_customer_name text default '',
  p_customer_phone text default '',
  p_plan_type text default 'lifetime',
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean_code text := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  v_plan text := case when p_plan_type in ('30d', '1y', 'lifetime') then p_plan_type else 'lifetime' end;
  v_exp timestamptz := case
    when v_plan = '30d' then now() + interval '30 days'
    when v_plan = '1y' then now() + interval '1 year'
    else null
  end;
  v_created public.license_keys%rowtype;
begin
  if not private.verify_admin_pin(p_admin_pin) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  if length(v_clean_code) < 4 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_code');
  end if;

  insert into public.license_keys (code, customer_name, customer_phone, plan_type, expires_at, notes)
  values (
    v_clean_code,
    left(coalesce(p_customer_name, ''), 120),
    left(coalesce(p_customer_phone, ''), 40),
    v_plan,
    v_exp,
    left(coalesce(p_notes, ''), 250)
  )
  returning * into v_created;

  return jsonb_build_object('ok', true, 'license', row_to_json(v_created));
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'reason', 'duplicate_code');
end;
$$;

create or replace function public.admin_reset_device(
  p_admin_pin text,
  p_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.verify_admin_pin(p_admin_pin) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  update public.license_keys
  set bound_device_id = null, device_label = '', activated_at = null
  where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_toggle_license_status(
  p_admin_pin text,
  p_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text := case when p_status = 'revoked' then 'revoked' else 'active' end;
begin
  if not private.verify_admin_pin(p_admin_pin) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  update public.license_keys
  set status = v_status
  where id = p_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_delete_license(
  p_admin_pin text,
  p_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.verify_admin_pin(p_admin_pin) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  delete from public.license_keys where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_change_pin(
  p_current_pin text,
  p_new_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.verify_admin_pin(p_current_pin) then
    return jsonb_build_object('ok', false, 'reason', 'unauthorized');
  end if;

  if length(trim(coalesce(p_new_pin, ''))) < 6 then
    return jsonb_build_object('ok', false, 'reason', 'pin_too_short');
  end if;

  update private.admin_settings
  set
    pin_hash = extensions.crypt(trim(p_new_pin), extensions.gen_salt('bf')),
    updated_at = now()
  where id = 1;

  return jsonb_build_object('ok', true);
end;
$$;

-- Explicitly grant EXECUTE only on the intended public RPC functions
revoke all on function public.activate_license(text, text, text) from public;
revoke all on function public.verify_license(text, text) from public;
revoke all on function public.admin_list_licenses(text) from public;
revoke all on function public.admin_create_license(text, text, text, text, text, text) from public;
revoke all on function public.admin_reset_device(text, uuid) from public;
revoke all on function public.admin_toggle_license_status(text, uuid, text) from public;
revoke all on function public.admin_delete_license(text, uuid) from public;
revoke all on function public.admin_change_pin(text, text) from public;

grant execute on function public.activate_license(text, text, text) to anon, authenticated;
grant execute on function public.verify_license(text, text) to anon, authenticated;
grant execute on function public.admin_list_licenses(text) to anon, authenticated;
grant execute on function public.admin_create_license(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.admin_reset_device(text, uuid) to anon, authenticated;
grant execute on function public.admin_toggle_license_status(text, uuid, text) to anon, authenticated;
grant execute on function public.admin_delete_license(text, uuid) to anon, authenticated;
grant execute on function public.admin_change_pin(text, text) to anon, authenticated;
