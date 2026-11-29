-- DEPRECATED AS A STANDALONE SCRIPT. Do not run this file separately.
-- Use complete-migration.sql instead; it combines this migration with multi-class
-- support, fixes policy checks, and installs the compatible backup restore function.

-- SAFE ADDITIVE MIGRATION: Student portal, requests and payment receipts.
-- Run only after exporting a fresh backup and reviewing this file.
-- Does not delete or rewrite existing student/term/session/payment rows.

create extension if not exists pgcrypto;

-- Link a Supabase Auth account to exactly one existing student.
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

create index if not exists idx_student_accounts_student on public.student_accounts(student_id);
create index if not exists idx_lesson_requests_student_created on public.lesson_requests(student_id, created_at desc);
create index if not exists idx_payment_submissions_status_created on public.payment_submissions(status, created_at desc);
create index if not exists idx_payment_transactions_term on public.payment_transactions(term_id, paid_on desc);

-- SECURITY DEFINER helpers avoid recursive RLS policy evaluation.
create or replace function public.is_class_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$ select exists(select 1 from public.admin_users a where a.user_id = auth.uid()) $$;

create or replace function public.current_student_id()
returns uuid language sql stable security definer set search_path = public, pg_temp
as $$ select sa.student_id from public.student_accounts sa where sa.user_id = auth.uid() and sa.is_active limit 1 $$;

revoke all on function public.is_class_admin() from public;
revoke all on function public.current_student_id() from public;
grant execute on function public.is_class_admin() to authenticated;
grant execute on function public.current_student_id() to authenticated;

alter table public.student_accounts enable row level security;
alter table public.lesson_requests enable row level security;
alter table public.payment_submissions enable row level security;
alter table public.payment_transactions enable row level security;

-- Keep existing admin policies; add student read-only access to their own records.
drop policy if exists students_read_own on public.students;
create policy students_read_own on public.students for select to authenticated
using (id = public.current_student_id() and status = 'active');

drop policy if exists terms_read_own on public.terms;
create policy terms_read_own on public.terms for select to authenticated
using (student_id = public.current_student_id());

drop policy if exists sessions_read_own on public.sessions;
create policy sessions_read_own on public.sessions for select to authenticated
using (exists (select 1 from public.terms t where t.id = sessions.term_id and t.student_id = public.current_student_id()));

drop policy if exists payments_read_own on public.payments;
create policy payments_read_own on public.payments for select to authenticated
using (exists (select 1 from public.terms t where t.id = payments.term_id and t.student_id = public.current_student_id()));

-- Student can read only their own account mapping. Admin manages mappings through Edge Function.
drop policy if exists student_accounts_read_self on public.student_accounts;
create policy student_accounts_read_self on public.student_accounts for select to authenticated
using (user_id = auth.uid());
drop policy if exists student_accounts_admin_all on public.student_accounts;
create policy student_accounts_admin_all on public.student_accounts for all to authenticated
using (public.is_class_admin()) with check (public.is_class_admin());

-- Requests: students can create/read their own; only admin can review/update.
drop policy if exists lesson_requests_student_select on public.lesson_requests;
create policy lesson_requests_student_select on public.lesson_requests for select to authenticated
using (student_id = public.current_student_id() or public.is_class_admin());
drop policy if exists lesson_requests_student_insert on public.lesson_requests;
create policy lesson_requests_student_insert on public.lesson_requests for insert to authenticated
with check (student_id = public.current_student_id());
drop policy if exists lesson_requests_admin_update on public.lesson_requests;
create policy lesson_requests_admin_update on public.lesson_requests for update to authenticated
using (public.is_class_admin()) with check (public.is_class_admin());
drop policy if exists lesson_requests_admin_delete on public.lesson_requests;
create policy lesson_requests_admin_delete on public.lesson_requests for delete to authenticated
using (public.is_class_admin());

-- Payment submissions: student creates/read own submissions; admin reviews.
drop policy if exists payment_submissions_select on public.payment_submissions;
create policy payment_submissions_select on public.payment_submissions for select to authenticated
using (student_id = public.current_student_id() or public.is_class_admin());
drop policy if exists payment_submissions_student_insert on public.payment_submissions;
create policy payment_submissions_student_insert on public.payment_submissions for insert to authenticated
with check (student_id = public.current_student_id() and status = 'pending' and reviewed_by is null and exists (select 1 from public.terms t where t.id = term_id and t.student_id = public.current_student_id()));
drop policy if exists payment_submissions_admin_update on public.payment_submissions;
create policy payment_submissions_admin_update on public.payment_submissions for update to authenticated
using (public.is_class_admin()) with check (public.is_class_admin());

-- Transactions are private to admin; student can see no internal audit details here.
drop policy if exists payment_transactions_admin_all on public.payment_transactions;
create policy payment_transactions_admin_all on public.payment_transactions for all to authenticated
using (public.is_class_admin()) with check (public.is_class_admin());

revoke all on public.student_accounts, public.lesson_requests, public.payment_submissions, public.payment_transactions from anon;
grant select on public.student_accounts to authenticated;
grant select, insert, update, delete on public.lesson_requests to authenticated;
grant select, insert, update on public.payment_submissions to authenticated;
grant select, insert, update, delete on public.payment_transactions to authenticated;

-- Private bucket; receipts are never publicly readable.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-receipts', 'payment-receipts', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists receipt_upload_student_folder on storage.objects;
create policy receipt_upload_student_folder on storage.objects for insert to authenticated
with check (bucket_id = 'payment-receipts' and (storage.foldername(name))[1] = public.current_student_id()::text);
drop policy if exists receipt_read_owner_or_admin on storage.objects;
create policy receipt_read_owner_or_admin on storage.objects for select to authenticated
using (bucket_id = 'payment-receipts' and ((storage.foldername(name))[1] = public.current_student_id()::text or public.is_class_admin()));
drop policy if exists receipt_delete_admin on storage.objects;
create policy receipt_delete_admin on storage.objects for delete to authenticated
using (bucket_id = 'payment-receipts' and public.is_class_admin());

-- Payment approval creates an auditable transaction and marks the term settled.
create or replace function public.review_payment_submission(p_submission_id uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security invoker set search_path = public, pg_temp
as $$
declare s public.payment_submissions%rowtype;
begin
  if not public.is_class_admin() then raise exception 'دسترسی غیرمجاز'; end if;
  select * into s from public.payment_submissions where id = p_submission_id for update;
  if not found or s.status <> 'pending' then raise exception 'درخواست پرداخت معتبر یا در انتظار بررسی نیست'; end if;
  if p_approve then
    update public.payment_submissions set status='approved', reviewed_at=now(), reviewed_by=auth.uid(), rejection_reason=null where id=s.id;
    insert into public.payment_transactions(term_id, amount, paid_on, method, source, notes, recorded_by, submission_id)
    values (s.term_id, s.amount, current_date, coalesce(s.external_channel,'website')::text, 'رسید هنرجو', s.note, auth.uid(), s.id);
    update public.payments p set status = case when (select coalesce(sum(pt.amount),0) from public.payment_transactions pt where pt.term_id=s.term_id) >= p.amount then 'paid' else 'unpaid' end, paid_at = case when (select coalesce(sum(pt.amount),0) from public.payment_transactions pt where pt.term_id=s.term_id) >= p.amount then current_date else null end where p.term_id=s.term_id;
  else
    update public.payment_submissions set status='rejected', reviewed_at=now(), reviewed_by=auth.uid(), rejection_reason=nullif(trim(p_reason),'') where id=s.id;
  end if;
end; $$;
revoke all on function public.review_payment_submission(uuid, boolean, text) from public, anon;
grant execute on function public.review_payment_submission(uuid, boolean, text) to authenticated;

-- NOTE: Account creation is intentionally NOT done in browser SQL. Deploy the accompanying
-- Supabase Edge Function and set SERVICE_ROLE_KEY as a server-side secret (matching manage-student-account/index.ts).

create or replace function public.record_manual_payment(p_term_id uuid, p_amount bigint, p_paid_on date, p_method text, p_source text default null, p_notes text default null)
returns uuid language plpgsql security invoker set search_path = public, pg_temp
as $$
declare new_id uuid; fee bigint; total_paid bigint;
begin
  if not public.is_class_admin() then raise exception 'دسترسی غیرمجاز'; end if;
  if p_amount <= 0 then raise exception 'مبلغ باید بیشتر از صفر باشد'; end if;
  if p_method not in ('card_to_card','pos','cash','telegram','rubika','other') then raise exception 'روش پرداخت نامعتبر است'; end if;
  insert into public.payment_transactions(term_id,amount,paid_on,method,source,notes,recorded_by)
  values(p_term_id,p_amount,coalesce(p_paid_on,current_date),p_method,p_source,p_notes,auth.uid()) returning id into new_id;
  select amount into fee from public.payments where term_id=p_term_id;
  select coalesce(sum(amount),0) into total_paid from public.payment_transactions where term_id=p_term_id;
  if fee is not null and total_paid >= fee then
    update public.payments set status='paid',paid_at=coalesce(p_paid_on,current_date) where term_id=p_term_id;
  else
    update public.payments set status='unpaid',paid_at=null where term_id=p_term_id;
  end if;
  return new_id;
end; $$;
revoke all on function public.record_manual_payment(uuid,bigint,date,text,text,text) from public,anon;
grant execute on function public.record_manual_payment(uuid,bigint,date,text,text,text) to authenticated;

create table if not exists public.class_settings (
  id integer primary key default 1 check (id = 1),
  card_number text,
  account_holder text,
  payment_instructions text,
  telegram_contact text,
  rubika_contact text,
  updated_at timestamptz not null default now()
);
alter table public.class_settings enable row level security;
drop policy if exists class_settings_read_authenticated on public.class_settings;
create policy class_settings_read_authenticated on public.class_settings for select to authenticated using (true);
drop policy if exists class_settings_admin_manage on public.class_settings;
create policy class_settings_admin_manage on public.class_settings for all to authenticated using (public.is_class_admin()) with check (public.is_class_admin());
revoke all on public.class_settings from anon;
grant select, insert, update on public.class_settings to authenticated;
insert into public.class_settings(id) values(1) on conflict(id) do nothing;

-- Ask PostgREST to refresh its schema cache after creating the new tables and functions.
notify pgrst, 'reload schema';
