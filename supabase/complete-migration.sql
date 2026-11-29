
-- ============================================================
-- Guitar Class Manager - Complete additive migration
-- For the EXISTING database created from schema.sql.
-- Run this ONE file only, after exporting a fresh backup.
-- It installs student portal + multi-instrument classes + payments.
-- Existing student/term/session/payment rows are retained and linked.
-- ============================================================

begin;

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- A. Student portal tables
-- ------------------------------------------------------------

create table if not exists public.student_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  student_id uuid not null unique references public.students(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.lesson_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid references public.terms(id) on delete set null,
  request_type text not null check (request_type in ('reschedule','time_change','coordination','other')),
  preferred_date date,
  message text not null check (char_length(message) between 3 and 2000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  manager_reply text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid not null references public.terms(id) on delete cascade,
  amount bigint not null check (amount > 0),
  receipt_path text,
  external_channel text check (external_channel in ('website','telegram','rubika','other')),
  note text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  rejection_reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.terms(id) on delete cascade,
  amount bigint not null check (amount > 0),
  paid_on date not null default current_date,
  method text not null check (method in ('card_to_card','pos','cash','website','telegram','rubika','other')),
  source text,
  notes text,
  recorded_by uuid references auth.users(id) on delete set null,
  submission_id uuid references public.payment_submissions(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Phone → Auth user mapping used by the Edge Function. Service role only (no client access).
create table if not exists public.phone_login_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone_number text not null unique,
  created_at timestamptz not null default now(),
  constraint phone_login_accounts_iran_phone_chk check (phone_number ~ '^\+989[0-9]{9}$')
);

alter table public.phone_login_accounts enable row level security;
revoke all on public.phone_login_accounts from anon, authenticated;
grant all on public.phone_login_accounts to service_role;

create table if not exists public.class_settings (
  id integer primary key default 1 check (id = 1),
  card_number text,
  account_holder text,
  payment_instructions text,
  telegram_contact text,
  rubika_contact text,
  updated_at timestamptz not null default now()
);

create index if not exists idx_student_accounts_student on public.student_accounts(student_id);
create index if not exists idx_lesson_requests_student_created on public.lesson_requests(student_id, created_at desc);
create index if not exists idx_payment_submissions_status_created on public.payment_submissions(status, created_at desc);
create index if not exists idx_payment_transactions_term on public.payment_transactions(term_id, paid_on desc);

-- SECURITY DEFINER helpers prevent recursive RLS checks.

create or replace function public.is_class_admin()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.admin_users a where a.user_id = auth.uid())
$$;

create or replace function public.current_student_id()
returns uuid
language sql stable security definer
set search_path = public, pg_temp
as $$
  select sa.student_id
  from public.student_accounts sa
  where sa.user_id = auth.uid() and sa.is_active = true
  limit 1
$$;

revoke all on function public.is_class_admin() from public, anon;
revoke all on function public.current_student_id() from public, anon;
grant execute on function public.is_class_admin() to authenticated;
grant execute on function public.current_student_id() to authenticated;

alter table public.student_accounts enable row level security;
alter table public.lesson_requests enable row level security;
alter table public.payment_submissions enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.class_settings enable row level security;

-- Students may read only their own core records. Existing admin policies remain.

drop policy if exists students_read_own on public.students;
create policy students_read_own on public.students
for select to authenticated
using (id = public.current_student_id() and status = 'active');

drop policy if exists terms_read_own on public.terms;
create policy terms_read_own on public.terms
for select to authenticated
using (student_id = public.current_student_id());

drop policy if exists sessions_read_own on public.sessions;
create policy sessions_read_own on public.sessions
for select to authenticated
using (exists (
  select 1 from public.terms t
  where t.id = sessions.term_id and t.student_id = public.current_student_id()
));

drop policy if exists payments_read_own on public.payments;
create policy payments_read_own on public.payments
for select to authenticated
using (exists (
  select 1 from public.terms t
  where t.id = payments.term_id and t.student_id = public.current_student_id()
));

drop policy if exists student_accounts_read_self on public.student_accounts;
create policy student_accounts_read_self on public.student_accounts
for select to authenticated using (user_id = auth.uid());

drop policy if exists student_accounts_admin_all on public.student_accounts;
create policy student_accounts_admin_all on public.student_accounts
for all to authenticated
using (public.is_class_admin()) with check (public.is_class_admin());

drop policy if exists lesson_requests_student_select on public.lesson_requests;
create policy lesson_requests_student_select on public.lesson_requests
for select to authenticated
using (student_id = public.current_student_id() or public.is_class_admin());

-- Students can only submit pending requests.

drop policy if exists lesson_requests_student_insert on public.lesson_requests;
create policy lesson_requests_student_insert on public.lesson_requests
for insert to authenticated
with check (
  student_id = public.current_student_id()
  and status = 'pending'
  and manager_reply is null
  and reviewed_at is null
  and (term_id is null or exists (
    select 1 from public.terms t
    where t.id = lesson_requests.term_id and t.student_id = public.current_student_id()
  ))
);

drop policy if exists lesson_requests_admin_update on public.lesson_requests;
create policy lesson_requests_admin_update on public.lesson_requests
for update to authenticated
using (public.is_class_admin()) with check (public.is_class_admin());

drop policy if exists lesson_requests_admin_delete on public.lesson_requests;
create policy lesson_requests_admin_delete on public.lesson_requests
for delete to authenticated using (public.is_class_admin());

drop policy if exists payment_submissions_select on public.payment_submissions;
create policy payment_submissions_select on public.payment_submissions
for select to authenticated
using (student_id = public.current_student_id() or public.is_class_admin());

-- Students can only submit pending payment records.

drop policy if exists payment_submissions_student_insert on public.payment_submissions;
create policy payment_submissions_student_insert on public.payment_submissions
for insert to authenticated
with check (
  student_id = public.current_student_id()
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
  and rejection_reason is null
  and (receipt_path is null or split_part(receipt_path, '/', 1) = public.current_student_id()::text)
  and exists (
    select 1 from public.terms t
    where t.id = payment_submissions.term_id and t.student_id = public.current_student_id()
  )
);

drop policy if exists payment_submissions_admin_update on public.payment_submissions;
create policy payment_submissions_admin_update on public.payment_submissions
for update to authenticated
using (public.is_class_admin()) with check (public.is_class_admin());

drop policy if exists payment_transactions_admin_all on public.payment_transactions;
create policy payment_transactions_admin_all on public.payment_transactions
for all to authenticated
using (public.is_class_admin()) with check (public.is_class_admin());

-- Students can read only their own payment transaction amounts and dates.
drop policy if exists payment_transactions_student_read_own on public.payment_transactions;
create policy payment_transactions_student_read_own on public.payment_transactions
for select to authenticated
using (exists (
  select 1 from public.terms t
  where t.id = payment_transactions.term_id
    and t.student_id = public.current_student_id()
));

-- Only the admin and an active linked student can read payment settings.

drop policy if exists class_settings_read_authenticated on public.class_settings;
create policy class_settings_read_authenticated on public.class_settings
for select to authenticated
using (public.is_class_admin() or public.current_student_id() is not null);

drop policy if exists class_settings_admin_manage on public.class_settings;
create policy class_settings_admin_manage on public.class_settings
for all to authenticated
using (public.is_class_admin()) with check (public.is_class_admin());

revoke all on public.student_accounts, public.lesson_requests, public.payment_submissions,
  public.payment_transactions, public.class_settings from anon;

grant select, insert on public.student_accounts to authenticated;
grant select, insert, update, delete on public.lesson_requests to authenticated;
grant select, insert, update on public.payment_submissions to authenticated;
grant select, insert, update, delete on public.payment_transactions to authenticated;
grant select, insert, update on public.class_settings to authenticated;

insert into public.class_settings(id) values (1) on conflict (id) do nothing;

-- ------------------------------------------------------------
-- B. Private receipt storage
-- ------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-receipts', 'payment-receipts', false, 5242880,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

drop policy if exists receipt_upload_student_folder on storage.objects;
create policy receipt_upload_student_folder on storage.objects
for insert to authenticated
with check (
  bucket_id = 'payment-receipts'
  and (storage.foldername(name))[1] = public.current_student_id()::text
);

drop policy if exists receipt_read_owner_or_admin on storage.objects;
create policy receipt_read_owner_or_admin on storage.objects
for select to authenticated
using (
  bucket_id = 'payment-receipts'
  and ((storage.foldername(name))[1] = public.current_student_id()::text or public.is_class_admin())
);

drop policy if exists receipt_delete_admin on storage.objects;
create policy receipt_delete_admin on storage.objects
for delete to authenticated
using (bucket_id = 'payment-receipts' and public.is_class_admin());

-- ------------------------------------------------------------
-- C. Multi-instrument / multi-class structure
-- ------------------------------------------------------------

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

-- Existing students and their old terms receive a legacy enrollment.

insert into public.class_enrollments(student_id, is_legacy)
select s.id, true
from public.students s
where not exists (
  select 1 from public.class_enrollments ce where ce.student_id = s.id
);

update public.terms t
set enrollment_id = ce.id
from public.class_enrollments ce
where ce.student_id = t.student_id
  and ce.is_legacy = true
  and t.enrollment_id is null;

alter table public.terms drop constraint if exists terms_student_id_term_number_key;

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
using (public.is_class_admin()) with check (public.is_class_admin());

drop policy if exists instruments_student_read_own on public.instruments;
create policy instruments_student_read_own on public.instruments
for select to authenticated
using (exists (
  select 1 from public.class_enrollments ce
  where ce.instrument_id = instruments.id
    and ce.student_id = public.current_student_id()
));

drop policy if exists class_enrollments_admin_all on public.class_enrollments;
create policy class_enrollments_admin_all on public.class_enrollments
for all to authenticated
using (public.is_class_admin()) with check (public.is_class_admin());

drop policy if exists class_enrollments_student_read_own on public.class_enrollments;
create policy class_enrollments_student_read_own on public.class_enrollments
for select to authenticated
using (student_id = public.current_student_id());

revoke all on public.instruments, public.class_enrollments from anon;
grant select, insert, update, delete on public.instruments, public.class_enrollments to authenticated;

-- ------------------------------------------------------------
-- D. Payment workflows
-- ------------------------------------------------------------

create or replace function public.review_payment_submission(
  p_submission_id uuid, p_approve boolean, p_reason text default null
)
returns void
language plpgsql security invoker
set search_path = public, pg_temp
as $$
declare
  s public.payment_submissions%rowtype;
  total_paid bigint;
  fee bigint;
begin
  if not public.is_class_admin() then raise exception 'دسترسی غیرمجاز'; end if;

  select * into s from public.payment_submissions where id = p_submission_id for update;

  if not found or s.status <> 'pending' then
    raise exception 'درخواست پرداخت معتبر یا در انتظار بررسی نیست';
  end if;

  if p_approve then
    update public.payment_submissions
    set status = 'approved', reviewed_at = now(), reviewed_by = auth.uid(), rejection_reason = null
    where id = s.id;

    insert into public.payment_transactions(
      term_id, amount, paid_on, method, source, notes, recorded_by, submission_id
    ) values (
      s.term_id, s.amount, current_date,
      coalesce(s.external_channel, 'website'), 'رسید هنرجو', s.note, auth.uid(), s.id
    );
  else
    update public.payment_submissions
    set status = 'rejected', reviewed_at = now(), reviewed_by = auth.uid(),
        rejection_reason = nullif(trim(p_reason), '')
    where id = s.id;
  end if;

  select amount into fee from public.payments where term_id = s.term_id;

  select coalesce(sum(amount), 0) into total_paid
  from public.payment_transactions where term_id = s.term_id;

  if fee is not null then
    update public.payments
    set status = case when total_paid >= fee then 'paid' else 'unpaid' end,
        paid_at = case when total_paid >= fee then current_date else null end
    where term_id = s.term_id;
  end if;
end;
$$;

revoke all on function public.review_payment_submission(uuid, boolean, text) from public, anon;
grant execute on function public.review_payment_submission(uuid, boolean, text) to authenticated;

create or replace function public.record_manual_payment(
  p_term_id uuid, p_amount bigint, p_paid_on date, p_method text,
  p_source text default null, p_notes text default null
)
returns uuid
language plpgsql security invoker
set search_path = public, pg_temp
as $$
declare
  new_id uuid;
  fee bigint;
  total_paid bigint;
begin
  if not public.is_class_admin() then raise exception 'دسترسی غیرمجاز'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'مبلغ باید بیشتر از صفر باشد'; end if;
  if p_method not in ('card_to_card','pos','cash','website','telegram','rubika','other') then
    raise exception 'روش پرداخت نامعتبر است';
  end if;

  insert into public.payment_transactions(term_id, amount, paid_on, method, source, notes, recorded_by)
  values (p_term_id, p_amount, coalesce(p_paid_on, current_date), p_method, p_source, p_notes, auth.uid())
  returning id into new_id;

  select amount into fee from public.payments where term_id = p_term_id;

  select coalesce(sum(amount), 0) into total_paid
  from public.payment_transactions where term_id = p_term_id;

  if fee is not null then
    update public.payments
    set status = case when total_paid >= fee then 'paid' else 'unpaid' end,
        paid_at = case when total_paid >= fee then coalesce(p_paid_on, current_date) else null end
    where term_id = p_term_id;
  end if;

  return new_id;
end;
$$;

revoke all on function public.record_manual_payment(uuid, bigint, date, text, text, text) from public, anon;
grant execute on function public.record_manual_payment(uuid, bigint, date, text, text, text) to authenticated;

-- ------------------------------------------------------------
-- E. Restore function v3
-- Supports old backups and optional newer arrays. Existing Auth users
-- are not recreated; linked student_accounts are preserved on replace.
-- ------------------------------------------------------------

create or replace function public.restore_backup(payload jsonb, mode text)
returns void
language plpgsql security invoker
set search_path = public, pg_temp
as $$
declare
  saved_accounts jsonb := '[]'::jsonb;
begin
  if not public.is_class_admin() then raise exception 'دسترسی غیرمجاز'; end if;

  if mode not in ('replace', 'merge') then
    raise exception 'حالت بازیابی نامعتبر است';
  end if;

  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'ساختار فایل پشتیبان معتبر نیست';
  end if;

  if mode = 'replace' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', user_id, 'student_id', student_id,
      'is_active', is_active, 'created_at', created_at
    )), '[]'::jsonb)
    into saved_accounts from public.student_accounts;

    delete from public.students;
    delete from public.instruments;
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
  select x.id, x.student_id, x.instrument_id, x.teacher_name,
         coalesce(x.is_legacy, false), coalesce(x.created_at, now()), coalesce(x.updated_at, now())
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

  -- Old v1 backups have no enrollment metadata; associate their terms with a legacy class.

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
  where t.enrollment_id is null and ce.student_id = t.student_id and ce.is_legacy = true;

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

  -- Optional portal data: restored only when included in the backup JSON.

  insert into public.lesson_requests(id, student_id, term_id, request_type, preferred_date, message, status, manager_reply, reviewed_at, created_at)
  select x.id, x.student_id, x.term_id, x.request_type, x.preferred_date, x.message,
         coalesce(x.status, 'pending'), x.manager_reply, x.reviewed_at, coalesce(x.created_at, now())
  from jsonb_to_recordset(coalesce(payload->'lesson_requests', '[]'::jsonb)) as x(
    id uuid, student_id uuid, term_id uuid, request_type text, preferred_date date,
    message text, status text, manager_reply text, reviewed_at timestamptz, created_at timestamptz
  ) on conflict do nothing;

  insert into public.payment_submissions(id, student_id, term_id, amount, receipt_path, external_channel, note, status, reviewed_at, reviewed_by, rejection_reason, created_at)
  select x.id, x.student_id, x.term_id, x.amount, x.receipt_path, x.external_channel, x.note,
         coalesce(x.status, 'pending'), x.reviewed_at, x.reviewed_by, x.rejection_reason, coalesce(x.created_at, now())
  from jsonb_to_recordset(coalesce(payload->'payment_submissions', '[]'::jsonb)) as x(
    id uuid, student_id uuid, term_id uuid, amount bigint, receipt_path text,
    external_channel text, note text, status text, reviewed_at timestamptz,
    reviewed_by uuid, rejection_reason text, created_at timestamptz
  ) on conflict do nothing;

  insert into public.payment_transactions(id, term_id, amount, paid_on, method, source, notes, recorded_by, submission_id, created_at)
  select x.id, x.term_id, x.amount, coalesce(x.paid_on, current_date), x.method,
         x.source, x.notes, x.recorded_by, x.submission_id, coalesce(x.created_at, now())
  from jsonb_to_recordset(coalesce(payload->'payment_transactions', '[]'::jsonb)) as x(
    id uuid, term_id uuid, amount bigint, paid_on date, method text, source text,
    notes text, recorded_by uuid, submission_id uuid, created_at timestamptz
  ) on conflict do nothing;

  insert into public.class_settings(id, card_number, account_holder, payment_instructions, telegram_contact, rubika_contact, updated_at)
  select x.id, x.card_number, x.account_holder, x.payment_instructions,
         x.telegram_contact, x.rubika_contact, coalesce(x.updated_at, now())
  from jsonb_to_recordset(
    case jsonb_typeof(payload->'class_settings')
      when 'object' then jsonb_build_array(payload->'class_settings')
      when 'array' then payload->'class_settings'
      else '[]'::jsonb
    end
  ) as x(
    id int, card_number text, account_holder text, payment_instructions text,
    telegram_contact text, rubika_contact text, updated_at timestamptz
  ) on conflict (id) do update set
    card_number = excluded.card_number,
    account_holder = excluded.account_holder,
    payment_instructions = excluded.payment_instructions,
    telegram_contact = excluded.telegram_contact,
    rubika_contact = excluded.rubika_contact,
    updated_at = excluded.updated_at;

  -- Restore account-to-student links after replace. Auth users/passwords remain untouched.

  if mode = 'replace' then
    insert into public.student_accounts(user_id, student_id, is_active, created_at)
    select x.user_id, x.student_id, coalesce(x.is_active, true), coalesce(x.created_at, now())
    from jsonb_to_recordset(saved_accounts) as x(
      user_id uuid, student_id uuid, is_active boolean, created_at timestamptz
    )
    where exists (select 1 from public.students s where s.id = x.student_id)
    on conflict (user_id) do nothing;
  end if;
end;
$$;

revoke all on function public.restore_backup(jsonb, text) from public, anon;
grant execute on function public.restore_backup(jsonb, text) to authenticated;

notify pgrst, 'reload schema';

commit;
