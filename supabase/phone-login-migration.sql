-- Additive migration: map phone numbers to existing Supabase Auth users.
-- Does not alter or delete existing students, classes, terms, sessions, payments, or auth users.

create table if not exists public.phone_login_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone_number text not null unique,
  created_at timestamptz not null default now(),
  constraint phone_login_accounts_iran_phone_chk check (phone_number ~ '^\+989[0-9]{9}$')
);

alter table public.phone_login_accounts enable row level security;
revoke all on public.phone_login_accounts from anon, authenticated;
grant all on public.phone_login_accounts to service_role;
