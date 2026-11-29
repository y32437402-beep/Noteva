-- DEPRECATED AS A STANDALONE SCRIPT. Do not run this file separately.
-- Use ../complete-migration.sql (supabase/complete-migration.sql) instead; it
-- applies portal + multi-class changes in the correct order and updates backup restore.

-- Guitar Class Manager: multi-class enrollment migration
-- Run this file ONCE in Supabase SQL Editor after downloading a fresh backup.
-- Additive migration: keeps students, terms, sessions, payments and portal records.

begin;

create extension if not exists pgcrypto;

create table if not exists public.instruments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.class_enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  instrument_id uuid references public.instruments(id) on delete set null,
  teacher_name text,
  is_legacy boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Current UI supports soft-detaching a class without deleting its history.
alter table public.class_enrollments
  add column if not exists is_active boolean not null default true;

alter table public.terms
  add column if not exists enrollment_id uuid
  references public.class_enrollments(id) on delete set null;

-- Give every existing student one legacy enrollment so their old terms remain grouped.
insert into public.class_enrollments(student_id, is_legacy)
select s.id, true
from public.students s
where not exists (
  select 1 from public.class_enrollments ce where ce.student_id = s.id
);

-- Attach old terms to the legacy enrollment without changing their student_id.
update public.terms t
set enrollment_id = ce.id
from public.class_enrollments ce
where ce.student_id = t.student_id
  and ce.is_legacy = true
  and t.enrollment_id is null;

-- Term numbers are unique per class, not globally per student.
alter table public.terms
  drop constraint if exists terms_student_id_term_number_key;

create unique index if not exists terms_enrollment_id_term_number_key
  on public.terms(enrollment_id, term_number)
  where enrollment_id is not null;

create index if not exists idx_class_enrollments_student
  on public.class_enrollments(student_id, created_at);
create index if not exists idx_class_enrollments_instrument
  on public.class_enrollments(instrument_id);
create index if not exists idx_terms_enrollment_id
  on public.terms(enrollment_id);

alter table public.instruments enable row level security;
alter table public.class_enrollments enable row level security;

drop policy if exists instruments_admin_all on public.instruments;
create policy instruments_admin_all on public.instruments
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

drop policy if exists class_enrollments_admin_all on public.class_enrollments;
create policy class_enrollments_admin_all on public.class_enrollments
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

-- Student portal can see only the class metadata belonging to its linked student.
drop policy if exists class_enrollments_student_read_own on public.class_enrollments;
create policy class_enrollments_student_read_own on public.class_enrollments
for select to authenticated
using (
  exists (
    select 1 from public.student_accounts sa
    where sa.student_id = class_enrollments.student_id
      and sa.user_id = auth.uid()
      and sa.is_active = true
  )
);

revoke all on public.instruments, public.class_enrollments from anon;
grant select, insert, update, delete on public.instruments, public.class_enrollments to authenticated;


-- Backup restore v2. Supports legacy v1 backups that do not contain class tables.
create or replace function public.restore_backup(payload jsonb, mode text)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from public.admin_users where user_id = (select auth.uid())) then
    raise exception 'دسترسی غیرمجاز';
  end if;
  if mode not in ('replace', 'merge') then
    raise exception 'حالت بازیابی نامعتبر است';
  end if;

  if mode = 'replace' then
    delete from public.students where true;
    delete from public.instruments where true;
  end if;

  insert into public.students(id, first_name, last_name, phone, start_date, notes, status, created_at)
  select x.id, x.first_name, x.last_name, x.phone, x.start_date, x.notes,
         coalesce(x.status, 'active'), coalesce(x.created_at, now())
  from jsonb_to_recordset(coalesce(payload->'students', '[]'::jsonb)) as x(
    id uuid, first_name text, last_name text, phone text, start_date date,
    notes text, status text, created_at timestamptz
  ) on conflict do nothing;

  insert into public.instruments(id, name, normalized_name, created_at)
  select x.id, x.name, x.normalized_name, coalesce(x.created_at, now())
  from jsonb_to_recordset(coalesce(payload->'instruments', '[]'::jsonb)) as x(
    id uuid, name text, normalized_name text, created_at timestamptz
  ) on conflict do nothing;

  insert into public.class_enrollments(id, student_id, instrument_id, teacher_name, is_legacy, created_at, updated_at)
  select x.id, x.student_id,
         coalesce(
           (select i.id
            from public.instruments i
            join jsonb_to_recordset(coalesce(payload->'instruments', '[]'::jsonb)) as bi(
              id uuid, name text, normalized_name text, created_at timestamptz
            ) on bi.normalized_name = i.normalized_name
            where bi.id = x.instrument_id
            limit 1),
           x.instrument_id
         ),
         x.teacher_name, coalesce(x.is_legacy, false),
         coalesce(x.created_at, now()), coalesce(x.updated_at, now())
  from jsonb_to_recordset(coalesce(payload->'class_enrollments', '[]'::jsonb)) as x(
    id uuid, student_id uuid, instrument_id uuid, teacher_name text,
    is_legacy boolean, created_at timestamptz, updated_at timestamptz
  ) on conflict do nothing;

  insert into public.terms(id, student_id, enrollment_id, term_number, title, start_date, end_date, total_sessions, status, created_at)
  select x.id, x.student_id, x.enrollment_id, x.term_number, x.title, x.start_date,
         x.end_date, x.total_sessions, coalesce(x.status, 'in_progress'), coalesce(x.created_at, now())
  from jsonb_to_recordset(coalesce(payload->'terms', '[]'::jsonb)) as x(
    id uuid, student_id uuid, enrollment_id uuid, term_number int, title text,
    start_date date, end_date date, total_sessions int, status text, created_at timestamptz
  ) on conflict do nothing;

  -- Legacy backups have no class_enrollments; create an unlabelled legacy class
  -- for any student whose imported terms still have no class association.
  insert into public.class_enrollments(student_id, is_legacy)
  select distinct t.student_id, true
  from public.terms t
  where t.enrollment_id is null
    and not exists (
      select 1 from public.class_enrollments ce
      where ce.student_id = t.student_id and ce.is_legacy = true
    );

  update public.terms t
  set enrollment_id = ce.id
  from public.class_enrollments ce
  where t.enrollment_id is null
    and ce.student_id = t.student_id
    and ce.is_legacy = true;

  insert into public.sessions(id, term_id, session_number, session_date, topic, held)
  select x.id, x.term_id, x.session_number, x.session_date, x.topic, coalesce(x.held, false)
  from jsonb_to_recordset(coalesce(payload->'sessions', '[]'::jsonb)) as x(
    id uuid, term_id uuid, session_number int, session_date date, topic text, held boolean
  ) on conflict do nothing;

  insert into public.payments(id, term_id, amount, status, paid_at)
  select x.id, x.term_id, x.amount, coalesce(x.status, 'unpaid'), x.paid_at
  from jsonb_to_recordset(coalesce(payload->'payments', '[]'::jsonb)) as x(
    id uuid, term_id uuid, amount bigint, status text, paid_at date
  ) on conflict do nothing;
end;
$$;

revoke all on function public.restore_backup(jsonb, text) from public, anon;
grant execute on function public.restore_backup(jsonb, text) to authenticated;

-- Existing student portal continues to read terms through student_id.
-- Add class context to the student's own class enrollments.
notify pgrst, 'reload schema';

commit;
