
-- ============================================================
-- Guitar Class Manager
-- Database schema + Single Admin Security
-- ============================================================

-- 1. Students
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  phone text not null,
  start_date date not null,
  notes text,
  status text not null default 'active'
    check (status in ('active', 'inactive')),
  created_at timestamptz not null default now()
);

-- 2. Terms
create table if not exists public.terms (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null
    references public.students(id) on delete cascade,
  term_number integer not null check (term_number > 0),
  title text,
  start_date date not null,
  end_date date,
  total_sessions integer not null
    check (total_sessions between 1 and 100),
  status text not null default 'in_progress'
    check (status in ('in_progress', 'completed')),
  created_at timestamptz not null default now(),
  unique (student_id, term_number)
);

-- 3. Sessions
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null
    references public.terms(id) on delete cascade,
  session_number integer not null check (session_number > 0),
  session_date date,
  topic text,
  held boolean not null default false,
  unique (term_id, session_number)
);

-- 4. Payments
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null unique
    references public.terms(id) on delete cascade,
  amount bigint not null default 0 check (amount >= 0),
  status text not null default 'unpaid'
    check (status in ('paid', 'unpaid')),
  paid_at date
);

-- 5. Authorized admin accounts
-- Only accounts manually added by the project owner
-- can access application data.

create table if not exists public.admin_users (
  user_id uuid primary key
    references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 6. Enable Row Level Security
alter table public.students enable row level security;
alter table public.terms enable row level security;
alter table public.sessions enable row level security;
alter table public.payments enable row level security;
alter table public.admin_users enable row level security;

-- 7. Remove old permissive policies
drop policy if exists "admin_all_students" on public.students;
drop policy if exists "admin_all_terms" on public.terms;
drop policy if exists "admin_all_sessions" on public.sessions;
drop policy if exists "admin_all_payments" on public.payments;

drop policy if exists "admin_select_own" on public.admin_users;
drop policy if exists "admin_manage_students" on public.students;
drop policy if exists "admin_manage_terms" on public.terms;
drop policy if exists "admin_manage_sessions" on public.sessions;
drop policy if exists "admin_manage_payments" on public.payments;

-- 8. Admin can only read their own authorization record
create policy "admin_select_own"
on public.admin_users
for select
to authenticated
using (user_id = (select auth.uid()));

-- 9. Students policies
create policy "admin_manage_students"
on public.students
for all
to authenticated
using (
  exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  )
);

-- 10. Terms policies
create policy "admin_manage_terms"
on public.terms
for all
to authenticated
using (
  exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  )
);

-- 11. Sessions policies
create policy "admin_manage_sessions"
on public.sessions
for all
to authenticated
using (
  exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  )
);

-- 12. Payments policies
create policy "admin_manage_payments"
on public.payments
for all
to authenticated
using (
  exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  )
);

-- 13. Permissions
revoke all on public.students from anon;
revoke all on public.terms from anon;
revoke all on public.sessions from anon;
revoke all on public.payments from anon;
revoke all on public.admin_users from anon;

grant usage on schema public to authenticated;

grant select, insert, update, delete
on public.students, public.terms, public.sessions, public.payments
to authenticated;

revoke all on public.admin_users from authenticated;
grant select on public.admin_users to authenticated;

-- 14. Backup restore function
-- replace: replace all existing data
-- merge: insert records without duplicate IDs/unique values

create or replace function public.restore_backup(payload jsonb, mode text)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin

  -- Only the registered admin can restore backups
  if not exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  ) then
    raise exception 'دسترسی غیرمجاز';
  end if;

  if mode not in ('replace', 'merge') then
    raise exception 'حالت بازیابی نامعتبر است';
  end if;

  if mode = 'replace' then
    delete from public.students where true;
  end if;

  insert into public.students (
    id, first_name, last_name, phone,
    start_date, notes, status, created_at
  )
  select
    x.id, x.first_name, x.last_name, x.phone,
    x.start_date, x.notes,
    coalesce(x.status, 'active'),
    coalesce(x.created_at, now())
  from jsonb_to_recordset(
    coalesce(payload->'students', '[]'::jsonb)
  ) as x(
    id uuid,
    first_name text,
    last_name text,
    phone text,
    start_date date,
    notes text,
    status text,
    created_at timestamptz
  )
  on conflict do nothing;

  insert into public.terms (
    id, student_id, term_number, title,
    start_date, end_date, total_sessions,
    status, created_at
  )
  select
    x.id, x.student_id, x.term_number, x.title,
    x.start_date, x.end_date, x.total_sessions,
    coalesce(x.status, 'in_progress'),
    coalesce(x.created_at, now())
  from jsonb_to_recordset(
    coalesce(payload->'terms', '[]'::jsonb)
  ) as x(
    id uuid,
    student_id uuid,
    term_number int,
    title text,
    start_date date,
    end_date date,
    total_sessions int,
    status text,
    created_at timestamptz
  )
  on conflict do nothing;

  insert into public.sessions (
    id, term_id, session_number,
    session_date, topic, held
  )
  select
    x.id, x.term_id, x.session_number,
    x.session_date, x.topic,
    coalesce(x.held, false)
  from jsonb_to_recordset(
    coalesce(payload->'sessions', '[]'::jsonb)
  ) as x(
    id uuid,
    term_id uuid,
    session_number int,
    session_date date,
    topic text,
    held boolean
  )
  on conflict do nothing;

  insert into public.payments (
    id, term_id, amount, status, paid_at
  )
  select
    x.id, x.term_id, x.amount,
    coalesce(x.status, 'unpaid'),
    x.paid_at
  from jsonb_to_recordset(
    coalesce(payload->'payments', '[]'::jsonb)
  ) as x(
    id uuid,
    term_id uuid,
    amount bigint,
    status text,
    paid_at date
  )
  on conflict do nothing;

end;
$$;

revoke all on function public.restore_backup(jsonb, text)
from public, anon;

grant execute on function public.restore_backup(jsonb, text)
to authenticated;

-- 15. Useful indexes
create index if not exists idx_terms_student_id
on public.terms(student_id);

create index if not exists idx_sessions_term_id
on public.sessions(term_id);

create index if not exists idx_payments_term_id
on public.payments(term_id);

-- ============================================================
-- Database setup completed.
-- Next: create the admin account and register its user_id.
-- ============================================================
