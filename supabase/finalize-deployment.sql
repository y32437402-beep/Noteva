-- Final additive fixes for the current Guitar Class Manager release.
-- Safe to run on the existing project after complete-migration.sql.
-- No student, term, session, payment, or account rows are deleted.

begin;

-- The current frontend filters detached classes using this flag.
alter table public.class_enrollments
  add column if not exists is_active boolean not null default true;

create index if not exists idx_class_enrollments_active_student
  on public.class_enrollments(student_id, is_active);

-- Students may see only the payment transactions attached to their own terms.
-- The admin-all policy remains in place for the manager.
drop policy if exists payment_transactions_student_read_own
  on public.payment_transactions;

create policy payment_transactions_student_read_own
  on public.payment_transactions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.terms t
      where t.id = payment_transactions.term_id
        and t.student_id = public.current_student_id()
    )
  );

grant select on public.payment_transactions to authenticated;

notify pgrst, 'reload schema';

commit;
