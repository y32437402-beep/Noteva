import React from 'react';
import { useState } from 'react'
import { Check, Pencil } from 'lucide-react'
import { setSessionHeld, updateSession } from '../services/sessions'
import { setPaymentStatus } from '../services/payments'
import { toPersianError } from '../services/supabase'
import { useToast } from '../context/ToastContext'
import { faDigits, formatDate, formatToman } from '../utils/format'
import { paymentOf, sessionStats } from '../utils/terms'
import DateField from './DateField'

export default function TermCard({ term, onChanged, onEdit }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const sessions = [...(term.sessions ?? [])].sort((a, b) => a.session_number - b.session_number)
  const stats = sessionStats(term)
  const payment = paymentOf(term)
  const isPaid = payment?.status === 'paid'
  const statusLabel = term.status === 'in_progress' ? 'در حال برگزاری' : 'تکمیل‌شده'
  const title = term.title || `ترم ${faDigits(term.term_number)}`

  async function run(action) {
    if (busy) return
    setBusy(true)
    try {
      await action()
      await onChanged?.()
    } catch (err) {
      toast.show(toPersianError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const toggleSession = (s) => run(() => setSessionHeld(s, !s.held))
  const togglePayment = () =>
    run(() => setPaymentStatus(term.id, payment?.amount ?? 0, isPaid ? 'unpaid' : 'paid'))
  const saveSessionField = (s, field, value) => run(() => updateSession(s.id, { [field]: value || null }))

  return (
    <section className="term-card">
      <header className="term-head">
        <div>
          <h3>{title}</h3>
          <p className="meta">
            {formatDate(term.start_date)} تا {term.end_date ? formatDate(term.end_date) : 'ادامه دارد'} · {statusLabel}
          </p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => onEdit(term)}>
          <Pencil size={15} /> ویرایش ترم
        </button>
      </header>

      <p className="progress-text">
        <strong>{faDigits(stats.held)}</strong> از {faDigits(stats.total)} جلسه برگزار شد ·{' '}
        {faDigits(stats.remaining)} جلسه باقی مانده ({faDigits(stats.percent)}٪)
      </p>

      <div className="session-strip" role="group" aria-label="جلسات ترم">
        {sessions.map((s) => (
          <button
            key={s.id}
            className={`session-dot ${s.held ? 'is-held' : ''}`}
            onClick={() => toggleSession(s)}
            disabled={busy}
            aria-pressed={s.held}
            aria-label={`جلسه ${faDigits(s.session_number)} ${s.held ? 'برگزار شده' : 'برگزار نشده'}`}
          >
            {s.held ? <Check size={16} /> : faDigits(s.session_number)}
          </button>
        ))}
      </div>

      <div className="bar" aria-hidden="true">
        <span style={{ width: `${stats.percent}%` }} />
      </div>

      <footer className="term-foot">
        <div>
          <span className="meta">مبلغ شهریه</span>
          <strong className="amount">{payment ? formatToman(payment.amount) : '—'}</strong>
          {isPaid && payment.paid_at && <span className="meta"> · تاریخ پرداخت: {formatDate(payment.paid_at)}</span>}
        </div>
        <button
          className={`pay-btn ${isPaid ? 'is-paid' : 'is-unpaid'}`}
          onClick={togglePayment}
          disabled={busy || !payment}
          title="برای تغییر وضعیت پرداخت کلیک کنید"
        >
          {isPaid ? 'تسویه‌شده' : 'پرداخت‌نشده'}
        </button>
      </footer>

      <details className="session-details">
        <summary>جزئیات جلسات (تاریخ و موضوع)</summary>
        {sessions.map((s) => (
          <div className="session-row" key={s.id}>
            <span className="meta">جلسه {faDigits(s.session_number)}</span>
            <DateField
              value={s.session_date}
              onChange={(iso) => iso !== (s.session_date ?? '') && saveSessionField(s, 'session_date', iso)}
            />
            <input
              className="input"
              placeholder="موضوع جلسه (اختیاری)"
              defaultValue={s.topic ?? ''}
              onBlur={(e) => e.target.value !== (s.topic ?? '') && saveSessionField(s, 'topic', e.target.value.trim())}
              aria-label={`موضوع جلسه ${faDigits(s.session_number)}`}
            />
          </div>
        ))}
      </details>
    </section>
  )
}
