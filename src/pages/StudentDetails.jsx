
import React from 'react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  BookOpen,
  ChevronRight,
  Pencil,
  Trash2,
  Unlink,
  GraduationCap,
  UserRound,
  CalendarDays,
  Archive,
} from 'lucide-react'

import {
  deleteStudent,
  detachEnrollment,
  fetchStudent,
} from '../services/students'

import {
  db,
  supabase,
  toPersianError,
} from '../services/supabase'

import { useToast } from '../context/ToastContext'
import {
  faDigits,
  fullName,
  formatDate,
} from '../utils/format'

import StudentForm from '../components/StudentForm'
import ConfirmModal from '../components/ConfirmModal'
import EmptyState from '../components/EmptyState'
import Loading from '../components/Loading'
import Notice from '../components/Notice'

export default function StudentDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [student, setStudent] = useState(undefined)
  const [error, setError] = useState('')

  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  const [selectedEnrollment, setSelectedEnrollment] = useState(null)
  const [detachBusy, setDetachBusy] = useState(false)

  const [account, setAccount] = useState(null)
  const [accountPassword, setAccountPassword] = useState('')
  const [accountPhone, setAccountPhone] = useState('')
  const [accountBusy, setAccountBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const record = await fetchStudent(id)

      setStudent(record)
      setAccountPhone(record?.phone || '')
      setError('')
    } catch (e) {
      setError(toPersianError(e))
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    let cancelled = false

    db()
      .from('student_accounts')
      .select('user_id,is_active')
      .eq('student_id', id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return

        if (error) {
          console.error('Load student account error:', error)
          return
        }

        setAccount(data ?? null)
      })

    return () => {
      cancelled = true
    }
  }, [id])

  async function manageStudentAccount(action, extra = {}) {
    setAccountBusy(true)

    try {
      if (!supabase) {
        throw new Error('اتصال Supabase تنظیم نشده است.')
      }

      const apiKey = import.meta.env.VITE_SUPABASE_ANON_KEY

      if (!apiKey) {
        throw new Error('کلید عمومی Supabase در تنظیمات پروژه پیدا نشد.')
      }

      const { data, error } = await supabase.functions.invoke(
        'manage-student-account',
        {
          body: {
            action,
            studentId: id,
            ...extra,
          },
          headers: {
            apikey: apiKey,
          },
        }
      )

      if (error) {
        console.error('Manage student account error:', error)
        throw error
      }

      if (data?.error) {
        throw new Error(data.error)
      }

      if (action === 'create') {
        setAccount({ is_active: true })
        setAccountPassword('')
      }

      if (action === 'set-active') {
        setAccount((current) => ({
          ...current,
          is_active: extra.active,
        }))
      }

      toast.show('اطلاعات حساب هنرجو به‌روزرسانی شد.')
    } catch (e) {
      console.error('Student account operation failed:', e)
      toast.show(toPersianError(e), 'error')
    } finally {
      setAccountBusy(false)
    }
  }

  async function handleDetachEnrollment() {
    if (!selectedEnrollment || !student) return

    setDetachBusy(true)

    try {
      await detachEnrollment(selectedEnrollment.id, student.id)

      const className =
        selectedEnrollment.instruments?.name || 'کلاس'

      toast.show(`کلاس ${className} از فهرست فعال هنرجو جدا شد.`)

      setSelectedEnrollment(null)
      await load()
    } catch (err) {
      console.error('Detach enrollment error:', err)
      toast.show(toPersianError(err), 'error')
    } finally {
      setDetachBusy(false)
    }
  }

  async function handleDeleteStudent() {
    setBusy(true)

    try {
      // Remove the login account first so no orphaned Auth user keeps the phone number locked.
      // Only needed when the student actually has a login account; students without one
      // are deleted without calling the function.
      if (account) {
        const { data: accountResult, error: accountError } = await supabase.functions.invoke(
          'manage-student-account',
          { body: { action: 'delete-student-account', studentId: student.id } },
        )
        if (accountError) throw accountError
        if (accountResult?.error) throw new Error(accountResult.error)
      }

      await deleteStudent(student.id)
      toast.show('هنرجو و تمام کلاس‌ها و سوابق او حذف شد.')
      navigate('/students', { replace: true })
    } catch (err) {
      toast.show(toPersianError(err), 'error')
      setBusy(false)
    }
  }

  if (error) {
    return <Notice message={error} onRetry={load} />
  }

  if (student === undefined) {
    return <Loading />
  }

  if (student === null) {
    return (
      <EmptyState
        title="هنرجو پیدا نشد"
        text="ممکن است این هنرجو حذف شده باشد."
        action={
          <Link to="/students" className="btn btn-ghost">
            بازگشت به فهرست
          </Link>
        }
      />
    )
  }

  const classes = (student.class_enrollments || []).filter(
    (item) => item.is_active !== false
  )

  const totalTerms = classes.reduce(
    (sum, item) => sum + (item.terms?.length || 0),
    0
  )

  return (
    <div className="student-details-page">
      <Link to="/students" className="back-link">
        <ChevronRight size={16} />
        هنرجویان
      </Link>

      <div className="student-profile-header">
        <div className="student-profile-main">
          <div className="student-profile-avatar">
            <UserRound size={29} />
          </div>

          <div className="student-profile-info">
            <div className="student-profile-name-row">
              <h1>{fullName(student)}</h1>

              <span
                className={`badge ${
                  student.status === 'active'
                    ? 'badge-active'
                    : 'badge-inactive'
                }`}
              >
                {student.status === 'active' ? 'فعال' : 'غیرفعال'}
              </span>
            </div>

            <p className="student-profile-subtitle">
              <span dir="ltr">{faDigits(student.phone)}</span>
              <span className="student-profile-dot">•</span>
              شروع آموزش: {formatDate(student.start_date)}
            </p>

            <p className="student-profile-created">
              تاریخ ثبت در سیستم: {formatDate(student.created_at?.slice(0, 10))}
            </p>
          </div>
        </div>

        <div className="student-profile-actions">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setEditOpen(true)}
          >
            <Pencil size={15} />
            ویرایش اطلاعات
          </button>

          <button
            className="btn btn-ghost btn-sm btn-text-danger"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={15} />
            حذف هنرجو
          </button>
        </div>

        {student.notes && (
          <div className="student-profile-notes">
            {student.notes}
          </div>
        )}
      </div>

      <section className="section student-classes-section">
        <div className="student-section-heading">
          <div>
            <span className="student-section-eyebrow">
              EDUCATION RECORDS
            </span>
            <h2>کلاس‌های هنرجو</h2>
            <p>مدیریت پرونده‌های آموزشی و سوابق هر ساز</p>
          </div>

          <div className="student-class-count">
            <GraduationCap size={19} />
            <strong>{faDigits(classes.length)}</strong>
            <span>کلاس فعال</span>
          </div>
        </div>

        {classes.length ? (
          <div className="student-class-grid">
            {classes.map((item) => {
              const terms = item.terms || []

              const active = terms.find(
                (term) => term.status === 'in_progress'
              )

              return (
                <article
                  className="student-class-card"
                  key={item.id}
                >
                  <div className="student-class-card-top">
                    <div className="student-class-icon">
                      <BookOpen size={22} />
                    </div>

                    <span className="student-class-status">
                      فعال
                    </span>
                  </div>

                  <div className="student-class-content">
                    <span className="student-class-label">
                      پرونده آموزشی
                    </span>

                    <h3>
                      {item.instruments?.name || 'ساز ثبت‌نشده'}
                    </h3>

                    <div className="student-class-teacher">
                      <UserRound size={15} />
                      <span>
                        مدرس: {item.teacher_name || 'ثبت نشده'}
                      </span>
                    </div>

                    <div className="student-class-term">
                      <CalendarDays size={15} />
                      <span>
                        {active
                          ? `ترم فعال: ${faDigits(active.term_number)}`
                          : terms.length
                            ? `${faDigits(terms.length)} ترم ثبت‌شده`
                            : 'هنوز ترمی ثبت نشده'}
                      </span>
                    </div>
                  </div>

                  <div className="student-class-footer">
                    <Link
                      to={`/students/${student.id}/classes/${item.id}`}
                      className="student-class-open"
                    >
                      ورود به پرونده کلاس
                      <ChevronRight size={16} />
                    </Link>

                    <button
                      type="button"
                      className="student-class-detach"
                      title="جدا کردن کلاس از هنرجو"
                      onClick={() => setSelectedEnrollment(item)}
                    >
                      <Unlink size={16} />
                      <span>جدا کردن کلاس</span>
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="student-classes-empty">
            <div className="student-empty-icon">
              <Archive size={27} />
            </div>

            <h3>کلاس فعالی ثبت نشده است</h3>
            <p>
              برای این هنرجو هنوز کلاس فعالی وجود ندارد.
              از بخش ویرایش اطلاعات می‌توانی کلاس جدید اضافه کنی.
            </p>
          </div>
        )}
      </section>

      <section className="section student-account-section">
        <div className="student-section-heading">
          <div>
            <span className="student-section-eyebrow">
              STUDENT ACCESS
            </span>
            <h2>حساب کاربری هنرجو</h2>
            <p>مدیریت دسترسی هنرجو به پنل اختصاصی</p>
          </div>
        </div>

        <div className="panel account-panel student-account-panel">
          {account ? (
            <>
              <div className="student-account-status-row">
                <div>
                  <strong>حساب ورود هنرجو</strong>
                  <p className="meta">
                    شماره ورود:
                    {' '}
                    <b dir="ltr">{student.phone}</b>
                  </p>
                </div>

                <span
                  className={`badge ${
                    account.is_active
                      ? 'badge-active'
                      : 'badge-inactive'
                  }`}
                >
                  {account.is_active ? 'فعال' : 'غیرفعال'}
                </span>
              </div>

              <div className="head-actions student-account-actions">
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={accountBusy}
                  onClick={() =>
                    manageStudentAccount('set-student-phone')
                  }
                >
                  اتصال / به‌روزرسانی شماره ورود
                </button>

                <button
                  className="btn btn-ghost btn-sm"
                  disabled={accountBusy}
                  onClick={() =>
                    manageStudentAccount('set-active', {
                      active: !account.is_active,
                    })
                  }
                >
                  {account.is_active
                    ? 'غیرفعال‌کردن ورود'
                    : 'فعال‌کردن ورود'}
                </button>
              </div>

              <form
                className="account-reset"
                onSubmit={(e) => {
                  e.preventDefault()

                  manageStudentAccount('reset-password', {
                    password: accountPassword,
                  })
                }}
              >
                <label className="field">
                  <span>رمز جدید (حداقل ۸ کاراکتر)</span>

                  <input
                    className="input"
                    type="password"
                    minLength="8"
                    required
                    value={accountPassword}
                    onChange={(e) =>
                      setAccountPassword(e.target.value)
                    }
                  />
                </label>

                <button
                  className="btn btn-ghost btn-sm"
                  disabled={accountBusy}
                >
                  تغییر رمز عبور
                </button>
              </form>
            </>
          ) : (
            <>
              <p className="meta">
                برای این هنرجو هنوز حساب ورود ساخته نشده است.
              </p>

              <form
                className="account-reset"
                onSubmit={(e) => {
                  e.preventDefault()

                  manageStudentAccount('create', {
                    password: accountPassword,
                    phone: accountPhone,
                  })
                }}
              >
                <label className="field">
                  <span>شماره ورود هنرجو</span>

                  <input
                    className="input"
                    dir="ltr"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="مثلاً 09123456789"
                    value={accountPhone}
                    onChange={(e) =>
                      setAccountPhone(e.target.value)
                    }
                    required
                  />
                </label>

                <p className="meta">
                  شماره‌ای که اینجا وارد می‌کنی به حساب ورود هنرجو
                  متصل می‌شود. می‌تواند با شماره تماس پرونده متفاوت باشد.
                </p>

                <label className="field">
                  <span>رمز اولیه (حداقل ۸ کاراکتر)</span>

                  <input
                    className="input"
                    type="password"
                    minLength="8"
                    required
                    value={accountPassword}
                    onChange={(e) =>
                      setAccountPassword(e.target.value)
                    }
                  />
                </label>

                <button
                  className="btn btn-primary"
                  disabled={accountBusy}
                >
                  {accountBusy
                    ? 'در حال ساخت حساب...'
                    : 'ساخت حساب هنرجو'}
                </button>
              </form>
            </>
          )}
        </div>
      </section>

      <StudentForm
        open={editOpen}
        student={student}
        onClose={() => setEditOpen(false)}
        onSaved={load}
      />

      <ConfirmModal
        open={Boolean(selectedEnrollment)}
        title="جدا کردن کلاس از هنرجو"
        text={
          selectedEnrollment
            ? `آیا مطمئنی کلاس «${selectedEnrollment.instruments?.name || 'بدون نام'}» از فهرست کلاس‌های فعال این هنرجو خارج شود؟ ترم‌ها، جلسات و سوابق پرداخت این کلاس حفظ می‌شوند.`
            : ''
        }
        confirmLabel="بله، جدا کردن کلاس"
        busy={detachBusy}
        onConfirm={handleDetachEnrollment}
        onCancel={() => {
          if (!detachBusy) setSelectedEnrollment(null)
        }}
      />

      <ConfirmModal
        open={confirmDelete}
        title="حذف هنرجو"
        text={`«${fullName(student)}» به‌همراه تمام کلاس‌ها، ترم‌ها، جلسات و سوابق پرداخت حذف می‌شود. این کار قابل بازگشت نیست.`}
        confirmLabel="حذف دائمی"
        danger
        busy={busy}
        onConfirm={handleDeleteStudent}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
