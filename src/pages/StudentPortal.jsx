import "./Portal.css";
import React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  LogOut,
  Wallet,
  GraduationCap,
  CheckCircle2,
  Clock3,
  CircleDollarSign,
  ShieldCheck,
  Music2,
  UserRound,
  CalendarDays,
  FileText,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import {
  createLessonRequest,
  fetchMyStudentData,
  submitPayment,
} from '../services/studentPortal'
import { toPersianError } from '../services/supabase'
import {
  faDigits,
  formatToman,
} from '../utils/format'
import Loading from '../components/Loading'
import Notice from '../components/Notice'

const statusText = {
  pending: 'در انتظار بررسی',
  approved: 'تأیید شده',
  rejected: 'نیازمند اصلاح',
}

const requestTypes = {
  reschedule: 'تغییر زمان جلسه',
  time_change: 'تغییر ساعت ثابت',
  coordination: 'هماهنگی با مدرس',
  other: 'سایر موارد',
}

// مبلغ شهریه را فقط از فیلدی می‌خوانیم که واقعاً در رکورد ترم وجود داشته باشد.
// اگر مبلغ شهریه در دیتابیس ثبت نشده باشد، به‌جای نمایش عدد اشتباه، «ثبت نشده» نشان می‌دهیم.
function getTermFinancials(term) {
  const amountFields = [
    'tuition_amount',
    'fee_amount',
    'total_amount',
    'amount',
    'price',
    'tuition',
  ]

  // payments.term_id is UNIQUE, so PostgREST returns the embedded payment as a single object
  // (not an array). Normalise both shapes so the amount is always read.
  const paymentRows = Array.isArray(term?.payments)
    ? term.payments
    : term?.payments
      ? [term.payments]
      : []
  const rawDue = amountFields
    .map((field) => term?.[field])
    .find((value) => value !== null && value !== undefined && value !== '')
    ?? paymentRows.find((item) => item?.amount !== null && item?.amount !== undefined)?.amount

  const dueAmount =
    rawDue === undefined ? null : Math.max(0, Number(rawDue) || 0)

  // تراکنش‌ها مبالغ واقعی پرداخت‌شده (کامل یا قسطی) را نگه می‌دارند.
  const transactions = Array.isArray(term?.payment_transactions)
    ? term.payment_transactions
    : []

  const transactionTotal = transactions.reduce(
    (sum, item) => sum + Math.max(0, Number(item.amount) || 0),
    0
  )

  // سازگاری با رکوردهای قدیمی که پیش از ثبت تراکنش‌ها فقط وضعیت paid داشتند.
  const legacyPaidTotal = paymentRows
    .filter((item) => item.status === 'paid')
    .reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0)

  const paidAmount = transactions.length > 0
    ? transactionTotal
    : legacyPaidTotal

  const isPaid = dueAmount !== null
    ? dueAmount > 0 && paidAmount >= dueAmount
    : paymentRows.length > 0 && paymentRows.every((item) => item.status === 'paid')

  const remainingAmount =
    dueAmount === null ? null : Math.max(0, dueAmount - paidAmount)

  return {
    dueAmount,
    paidAmount,
    remainingAmount,
    isPaid,
    isPartiallyPaid: paidAmount > 0 && !isPaid,
  }
}

function formatPortalDate(value) {
  if (!value) return '—'

  // تاریخ‌های YYYY-MM-DD را محلی می‌سازیم تا به‌خاطر timezone یک روز جابه‌جا نشوند.
  const dateOnly = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  const date = dateOnly
    ? new Date(
        Number(dateOnly[1]),
        Number(dateOnly[2]) - 1,
        Number(dateOnly[3])
      )
    : new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

export default function StudentPortal() {
  const { studentId, signOut, user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)

  const [request, setRequest] = useState({
    request_type: 'reschedule',
    term_id: '',
    preferred_date: '',
    message: '',
  })

  const [payment, setPayment] = useState({
    term_id: '',
    amount: '',
    external_channel: 'website',
    note: '',
    file: null,
  })

  const load = useCallback(async () => {
    try {
      setData(await fetchMyStudentData(studentId))
      setLoadError('')
    } catch (e) {
      // PGRST116 = the student row is not visible (missing or inactive student record).
      setLoadError(
        e?.code === 'PGRST116'
          ? 'اطلاعات هنرجوی شما پیدا نشد یا پرونده شما غیرفعال است. با مدیر آموزشگاه تماس بگیرید.'
          : toPersianError(e)
      )
    }
  }, [studentId])

  useEffect(() => {
    load()
  }, [load])

  const terms = useMemo(
    () =>
      [...(data?.student?.terms ?? [])]
        // ترم‌های متعلق به کلاسی که از پرونده هنرجو جدا شده، در پنل جاری نمایش داده نمی‌شوند.
        // ترم‌های قدیمی و رکوردهای دیتابیس حذف یا ویرایش نمی‌شوند.
        .filter((term) => term.class_enrollments?.is_active !== false)
        .sort((a, b) => (b.term_number ?? 0) - (a.term_number ?? 0)),
    [data]
  )

  const activeTerms = terms.filter(
    (term) => term.status === 'in_progress'
  )

  const activeTerm =
    activeTerms.find((term) => term.id === request.term_id) ??
    activeTerms[0] ??
    null

  const remainingSessions = activeTerms.reduce((sum, term) => {
    const held = (term.sessions ?? []).filter(
      (session) => session.held
    ).length

    return sum + Math.max(0, term.total_sessions - held)
  }, 0)

  const unpaid = terms.filter((term) => !getTermFinancials(term).isPaid)

  async function backToSelection() {
    await signOut()
    navigate('/', { replace: true })
  }

  async function handleLogout() {
    await signOut()
    navigate('/login', { replace: true })
  }

  async function sendRequest(e) {
    e.preventDefault()

    if (!activeTerm) {
      toast.show('برای ارسال درخواست، ابتدا یک ترم فعال انتخاب کنید.', 'error')
      return
    }

    setBusy(true)

    try {
      await createLessonRequest({
        ...request,
        student_id: studentId,
        term_id: activeTerm.id,
        preferred_date: request.preferred_date || null,
      })

      setRequest({
        request_type: 'reschedule',
        term_id: '',
        preferred_date: '',
        message: '',
      })

      toast.show('درخواست شما برای مدیر ارسال شد.')
      await load()
    } catch (e) {
      toast.show(toPersianError(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function sendPayment(e) {
    e.preventDefault()
    setBusy(true)

    try {
      await submitPayment({
        studentId,
        ...payment,
      })

      setPayment({
        term_id: '',
        amount: '',
        external_channel: 'website',
        note: '',
        file: null,
      })

      toast.show('اطلاعات پرداخت برای بررسی ارسال شد.')
      await load()
    } catch (e) {
      toast.show(toPersianError(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (!data) {
    return loadError
      ? <Notice message={loadError} onRetry={load} />
      : <Loading />
  }

  const { student, requests, submissions, settings } = data

  return (
    <main className="student-portal">

      {/* Header */}
      <header className="sp-header sp-animate">
        <div className="sp-brand">
          <div className="sp-brand-icon">
            <Music2 size={23} />
          </div>

          <div>
            <span className="sp-eyebrow">STUDENT PORTAL</span>
            <span className="sp-brand-name">پنل هنرجویان</span>
          </div>
        </div>

        <div className="sp-header-actions">
          <button
            className="sp-header-btn"
            onClick={backToSelection}
          >
            <ArrowRight size={16} />
            <span>انتخاب پنل</span>
          </button>

          <button
            className="sp-header-btn sp-logout"
            onClick={handleLogout}
          >
            <LogOut size={16} />
            <span>خروج</span>
          </button>
        </div>
      </header>

      {/* Welcome */}
      <section className="sp-welcome sp-animate">
        <div className="sp-welcome-content">
          <span className="sp-welcome-label">
            خوش آمدید
          </span>

          <h1>
            سلام {student.first_name} عزیز
          </h1>

          <p>
            اینجا می‌توانی وضعیت کلاس‌ها، جلسات آموزشی و شهریه‌های خودت را مشاهده کنی.
          </p>
        </div>

        <div className="sp-welcome-decoration">
          <GraduationCap size={82} strokeWidth={1} />
        </div>
      </section>

      {/* Statistics */}
      <section className="sp-stats">
        <article className="sp-stat-card sp-animate">
          <div className="sp-stat-icon blue">
            <BookOpen size={21} />
          </div>
          <div className="sp-stat-info">
            <span>ترم‌های فعال</span>
            <strong>{faDigits(activeTerms.length)}</strong>
          </div>
        </article>

        <article className="sp-stat-card sp-animate">
          <div className="sp-stat-icon cyan">
            <CalendarClock size={21} />
          </div>
          <div className="sp-stat-info">
            <span>جلسات باقی‌مانده</span>
            <strong>{faDigits(remainingSessions)}</strong>
          </div>
        </article>

        <article className="sp-stat-card sp-animate">
          <div className="sp-stat-icon amber">
            <Wallet size={21} />
          </div>
          <div className="sp-stat-info">
            <span>ترم‌های نیازمند تسویه</span>
            <strong className="sp-stat-money">
              {faDigits(unpaid.length)}
            </strong>
          </div>
        </article>
      </section>

      {/* Terms */}
      <section className="sp-section">
        <div className="sp-section-heading sp-animate">
          <div>
            <span className="sp-eyebrow">YOUR EDUCATION</span>
            <h2>ترم‌ها و حضور و غیاب</h2>
            <p>جزئیات روند آموزشی و وضعیت جلسات شما</p>
          </div>

          <div className="sp-section-counter">
            {faDigits(terms.length)} ترم
          </div>
        </div>

        {terms.length ? (
          <div className="sp-term-list">
            {terms.map((term, index) => {
              const sessions = [...(term.sessions ?? [])].sort(
                (a, b) => a.session_number - b.session_number
              )

              const heldCount = sessions.filter(
                (session) => session.held
              ).length

              const finance = getTermFinancials(term)
              const paid = finance.isPaid

              const progress = term.total_sessions
                ? Math.min(
                    100,
                    (heldCount / term.total_sessions) * 100
                  )
                : 0

              const instrument =
                term.class_enrollments?.instruments?.name

              return (
                <article
                  className="sp-term-card sp-animate"
                  key={term.id}
                  style={{ '--item-index': index }}
                >
                  <div className="sp-term-main">
                    <div className="sp-term-heading">
                      <div className="sp-term-icon">
                        <Music2 size={21} />
                      </div>

                      <div className="sp-term-title">
                        <span className="sp-term-instrument">
                          {instrument || 'پرونده آموزشی'}
                        </span>

                        <h3>
                          {term.title ||
                            `ترم ${faDigits(term.term_number)}`}
                        </h3>
                      </div>
                    </div>

                    <div className="sp-term-dates">
                      <CalendarDays size={15} />
                      <span>
                        {formatPortalDate(term.start_date)}
                        {term.end_date
                          ? ` تا ${formatPortalDate(term.end_date)}`
                          : ''}
                      </span>
                    </div>

                    <div className="sp-term-progress">
                      <div className="sp-progress-label">
                        <span>پیشرفت جلسات</span>
                        <strong>
                          {faDigits(heldCount)} از{' '}
                          {faDigits(term.total_sessions)}
                        </strong>
                      </div>

                      <div className="sp-progress-track">
                        <div
                          className="sp-progress-fill"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    <div className="sp-term-footer">
                      <span
                        className={`sp-payment-status ${
                          paid ? 'is-paid' : 'is-unpaid'
                        }`}
                      >
                        <CircleDollarSign size={14} />
                        {paid
                          ? 'تسویه‌شده'
                          : finance.isPartiallyPaid
                            ? 'پرداخت بخشی'
                            : 'پرداخت‌نشده'}
                      </span>

                      <span className="sp-term-session-count">
                        <strong>قیمت ترم:</strong>{' '}
                        {finance.dueAmount !== null
                          ? formatToman(finance.dueAmount)
                          : 'ثبت نشده'}
                      </span>
                      <span className="sp-term-session-count">
                        پرداخت‌شده: {formatToman(finance.paidAmount)}
                      </span>
                      {finance.remainingAmount !== null && finance.remainingAmount > 0 && (
                        <span className="sp-term-session-count">
                          مانده: {formatToman(finance.remainingAmount)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Vertical session list */}
                  <div className="sp-sessions-side">
                    <div className="sp-sessions-heading">
                      <div>
                        <CalendarClock size={17} />
                        <strong>جلسات ترم</strong>
                      </div>

                      <span>
                        {faDigits(sessions.length)}
                      </span>
                    </div>

                    {sessions.length ? (
                      <div className="sp-session-list">
                        {sessions.map((session) => (
                          <div
                            className={`sp-session-item ${
                              session.held ? 'is-held' : ''
                            }`}
                            key={session.id}
                          >
                            <div className="sp-session-number">
                              {session.held ? (
                                <CheckCircle2 size={17} />
                              ) : (
                                <span>
                                  {faDigits(session.session_number)}
                                </span>
                              )}
                            </div>

                            <div className="sp-session-content">
                              <strong>
                                جلسه {faDigits(session.session_number)}
                              </strong>

                              <span className="sp-session-date">
                                {session.session_date
                                  ? formatPortalDate(session.session_date)
                                  : 'تاریخ ثبت نشده'}
                              </span>

                              <p>
                                {session.topic ||
                                  'موضوعی برای این جلسه ثبت نشده است.'}
                              </p>
                            </div>

                            <span
                              className={`sp-session-status ${
                                session.held ? 'done' : 'waiting'
                              }`}
                            >
                              {session.held
                                ? 'برگزار شده'
                                : 'برگزار نشده'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="sp-no-sessions">
                        هنوز جلسه‌ای برای این ترم ثبت نشده است.
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="sp-empty sp-animate">
            <BookOpen size={30} />
            <strong>هنوز ترمی برای شما ثبت نشده است.</strong>
            <span>پس از ثبت ترم توسط مدرس، اطلاعات این بخش نمایش داده می‌شود.</span>
          </div>
        )}
      </section>

      {/* Forms */}
      <section className="sp-section">
        <div className="sp-section-heading sp-animate">
          <div>
            <span className="sp-eyebrow">STUDENT SERVICES</span>
            <h2>خدمات و درخواست‌ها</h2>
            <p>ارسال درخواست و ثبت اطلاعات پرداخت</p>
          </div>
        </div>

        <div className="sp-service-grid">

          {/* Lesson request */}
          <section className="sp-service-card sp-animate">
            <div className="sp-service-heading">
              <div className="sp-service-icon blue">
                <CalendarClock size={21} />
              </div>

              <div>
                <h3>درخواست هماهنگی جلسه</h3>
                <p>درخواست خود را برای بررسی مدرس ارسال کن.</p>
              </div>
            </div>

            <form className="sp-form" onSubmit={sendRequest}>
              <label className="sp-field">
                <span>کلاس / ترم موردنظر</span>

                <select
                  className="sp-input"
                  value={request.term_id}
                  onChange={(e) =>
                    setRequest({
                      ...request,
                      term_id: e.target.value,
                    })
                  }
                >
                  <option value="">انتخاب ترم فعال</option>

                  {activeTerms.map((term) => (
                    <option key={term.id} value={term.id}>
                      {term.class_enrollments?.instruments?.name
                        ? `${term.class_enrollments.instruments.name} · `
                        : ''}
                      {term.title || `ترم ${term.term_number}`}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sp-field">
                <span>نوع درخواست</span>

                <select
                  className="sp-input"
                  value={request.request_type}
                  onChange={(e) =>
                    setRequest({
                      ...request,
                      request_type: e.target.value,
                    })
                  }
                >
                  <option value="reschedule">تغییر زمان جلسه</option>
                  <option value="time_change">تغییر ساعت ثابت</option>
                  <option value="coordination">هماهنگی با مدرس</option>
                  <option value="other">سایر موارد</option>
                </select>
              </label>

              <label className="sp-field">
                <span>تاریخ پیشنهادی (اختیاری)</span>

                <input
                  className="sp-input"
                  type="date"
                  value={request.preferred_date}
                  onChange={(e) =>
                    setRequest({
                      ...request,
                      preferred_date: e.target.value,
                    })
                  }
                />
              </label>

              <label className="sp-field">
                <span>توضیحات</span>

                <textarea
                  className="sp-input"
                  rows="4"
                  required
                  placeholder="درخواست خود را اینجا بنویس..."
                  value={request.message}
                  onChange={(e) =>
                    setRequest({
                      ...request,
                      message: e.target.value,
                    })
                  }
                />
              </label>

              <button
                className="sp-submit-btn"
                disabled={busy || !activeTerms.length}
              >
                {busy ? 'در حال ارسال...' : 'ارسال درخواست'}
                <ArrowRight size={17} />
              </button>
            </form>

            <div className="sp-history">
              <h4>
                <Clock3 size={16} />
                سوابق درخواست‌ها
              </h4>

              {requests.length ? (
                requests.map((item) => (
                  <div className="sp-history-item" key={item.id}>
                    <div className="sp-history-icon">
                      <FileText size={16} />
                    </div>

                    <div className="sp-history-content">
                      <strong>
                        {requestTypes[item.request_type] || 'درخواست'}
                      </strong>
                      <p>{item.message}</p>

                      {item.manager_reply && (
                        <span className="sp-manager-reply">
                          پاسخ مدیر: {item.manager_reply}
                        </span>
                      )}

                      <small>
                        {statusText[item.status] || item.status}
                      </small>
                    </div>
                  </div>
                ))
              ) : (
                <p className="sp-history-empty">
                  هنوز درخواستی ارسال نکرده‌ای.
                </p>
              )}
            </div>
          </section>

          {/* Payment */}
          <section className="sp-service-card sp-animate">
            <div className="sp-service-heading">
              <div className="sp-service-icon amber">
                <Wallet size={21} />
              </div>

              <div>
                <h3>اعلام پرداخت شهریه</h3>
                <p>اطلاعات پرداخت را برای تأیید مدرس ارسال کن.</p>
              </div>
            </div>

            {settings?.card_number && (
              <div className="sp-payment-info">
                <div className="sp-payment-info-title">
                  <Wallet size={18} />
                  <strong>اطلاعات واریز شهریه</strong>
                </div>

                <div className="sp-card-number" dir="ltr">
                  {settings.card_number}
                </div>

                {settings.account_holder && (
                  <p>{settings.account_holder}</p>
                )}

                {settings.payment_instructions && (
                  <p>{settings.payment_instructions}</p>
                )}

                {settings.telegram_contact && (
                  <p>تلگرام: {settings.telegram_contact}</p>
                )}

                {settings.rubika_contact && (
                  <p>روبیکا: {settings.rubika_contact}</p>
                )}
              </div>
            )}

            <div className="sp-payment-notice">
              <ShieldCheck size={17} />
              <span>
                تسویه نهایی پس از بررسی و تأیید مدیر ثبت خواهد شد.
              </span>
            </div>

            <form className="sp-form" onSubmit={sendPayment}>
              <label className="sp-field">
                <span>ترم موردنظر</span>

                <select
                  className="sp-input"
                  required
                  value={payment.term_id}
                  onChange={(e) =>
                    setPayment({
                      ...payment,
                      term_id: e.target.value,
                    })
                  }
                >
                  <option value="">انتخاب ترم</option>

                  {unpaid.map((term) => (
                    <option key={term.id} value={term.id}>
                      {term.class_enrollments?.instruments?.name
                        ? `${term.class_enrollments.instruments.name} · `
                        : ''}
                      {term.title || `ترم ${term.term_number}`}
                      {getTermFinancials(term).remainingAmount !== null
                        ? ` · مانده: ${formatToman(getTermFinancials(term).remainingAmount)}`
                        : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sp-field">
                <span>مبلغ پرداختی (تومان)</span>

                <input
                  className="sp-input"
                  required
                  inputMode="numeric"
                  placeholder="مبلغ را وارد کن"
                  value={payment.amount}
                  onChange={(e) =>
                    setPayment({
                      ...payment,
                      amount: e.target.value,
                    })
                  }
                />
              </label>

              <label className="sp-field">
                <span>روش ارسال اطلاعات</span>

                <select
                  className="sp-input"
                  value={payment.external_channel}
                  onChange={(e) =>
                    setPayment({
                      ...payment,
                      external_channel: e.target.value,
                    })
                  }
                >
                  <option value="website">بارگذاری رسید در سایت</option>
                  <option value="telegram">تلگرام</option>
                  <option value="rubika">روبیکا</option>
                  <option value="other">سایر روش‌ها</option>
                </select>
              </label>

              <label className="sp-field">
                <span>رسید (اختیاری، تصویر یا PDF تا ۵ مگابایت)</span>

                <input
                  className="sp-input sp-file-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={(e) =>
                    setPayment({
                      ...payment,
                      file: e.target.files?.[0] ?? null,
                    })
                  }
                />
              </label>

              <label className="sp-field">
                <span>توضیحات (اختیاری)</span>

                <textarea
                  className="sp-input"
                  rows="3"
                  placeholder="توضیحات تکمیلی..."
                  value={payment.note}
                  onChange={(e) =>
                    setPayment({
                      ...payment,
                      note: e.target.value,
                    })
                  }
                />
              </label>

              <button
                className="sp-submit-btn sp-submit-amber"
                disabled={busy || !unpaid.length}
              >
                {busy ? 'در حال ارسال...' : 'ارسال برای بررسی'}
                <ArrowRight size={17} />
              </button>
            </form>

            <div className="sp-history">
              <h4>
                <Clock3 size={16} />
                سوابق پرداخت‌های ارسالی
              </h4>

              {submissions.length ? (
                submissions.map((item) => (
                  <div className="sp-history-item" key={item.id}>
                    <div className="sp-history-icon amber">
                      <Wallet size={16} />
                    </div>

                    <div className="sp-history-content">
                      <strong>{formatToman(item.amount)}</strong>
                      <p>
                        {formatPortalDate(item.created_at)}
                      </p>

                      {item.rejection_reason && (
                        <span className="sp-manager-reply">
                          دلیل اصلاح: {item.rejection_reason}
                        </span>
                      )}

                      <small>
                        {statusText[item.status] || item.status}
                      </small>
                    </div>
                  </div>
                ))
              ) : (
                <p className="sp-history-empty">
                  هنوز اطلاعات پرداختی ارسال نکرده‌ای.
                </p>
              )}
            </div>
          </section>
        </div>
      </section>

      {/* Account */}
      <section className="sp-section sp-account-section">
        <div className="sp-section-heading sp-animate">
          <div>
            <span className="sp-eyebrow">ACCOUNT INFORMATION</span>
            <h2>اطلاعات حساب</h2>
          </div>
        </div>

        <div className="sp-account-card sp-animate">
          <div className="sp-account-avatar">
            <UserRound size={22} />
          </div>

          <div className="sp-account-info">
            <strong>
              {student.first_name} {student.last_name}
            </strong>
            <span dir="ltr">{faDigits(student.phone)}</span>
            <span dir="ltr">{user?.email}</span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="sp-footer sp-animate">
        <div className="sp-footer-line" />
        <ShieldCheck size={15} />
        <span>تمام اطلاعات شما محفوظ است!</span>
        <div className="sp-footer-line" />
      </footer>

    </main>
  )
}
