import React from 'react';
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchAllTerms } from '../services/terms'
import { setPaymentStatus } from '../services/payments'
import { toPersianError } from '../services/supabase'
import { useToast } from '../context/ToastContext'
import { faDigits, fullName, formatDate, formatToman, toFa } from '../utils/format'
import { paymentOf } from '../utils/terms'
import Loading from '../components/Loading'
import Notice from '../components/Notice'
import EmptyState from '../components/EmptyState'
import PaymentBadge from '../components/PaymentBadge'

const FILTERS = [
  { key: 'unpaid', label: 'پرداخت‌نشده' },
  { key: 'paid', label: 'تسویه‌شده' },
  { key: 'all', label: 'همه' },
]

export default function Payments() {
  const toast = useToast()
  const [terms, setTerms] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('unpaid')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    try {
      setTerms(await fetchAllTerms())
      setError('')
    } catch (e) {
      setError(toPersianError(e))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function toggle(t) {
    if (busyId) return
    const p = paymentOf(t)
    setBusyId(t.id)
    try {
      await setPaymentStatus(t.id, p?.amount ?? 0, p?.status === 'paid' ? 'unpaid' : 'paid')
      await load()
    } catch (err) {
      toast.show(toPersianError(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  if (error) return <Notice message={error} onRetry={load} />
  if (!terms) return <Loading />

  const rows = terms.map((t) => ({ ...t, pay: paymentOf(t) }))
  const list = rows.filter((t) => {
    if (filter === 'all') return true
    if (filter === 'paid') return t.pay?.status === 'paid'
    return t.pay?.status !== 'paid'
  })
  const unpaidTotal = rows.filter((t) => t.pay?.status !== 'paid').reduce((n, t) => n + Number(t.pay?.amount ?? 0), 0)

  return (
    <>
      <div className="page-head">
        <div>
          <h1>شهریه‌ها</h1>
          <p>مجموع شهریه پرداخت‌نشده: <strong className="amount">{formatToman(unpaidTotal)}</strong></p>
        </div>
      </div>

      <div className="toolbar">
        <div className="tabs" role="tablist">
          {FILTERS.map((f) => (
            <button key={f.key} role="tab" aria-selected={filter === f.key} className={filter === f.key ? 'active' : ''} onClick={() => setFilter(f.key)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState title="موردی برای نمایش نیست" />
      ) : (
        <div className="list">
          {list.map((t) => (
            <div key={t.id} className="row">
              <div className="row-main">
                <Link to={t.class_enrollments?.id ? `/students/${t.students?.id}/classes/${t.class_enrollments.id}` : `/students/${t.students?.id}`}><strong>{t.students ? fullName(t.students) : '—'}</strong></Link>
                <span className="meta">
                  {t.class_enrollments?.instruments?.name ? `${t.class_enrollments.instruments.name} · ` : ''}{t.title || `ترم ${faDigits(t.term_number)}`}
                  {t.pay?.status === 'paid' && t.pay.paid_at ? ` · پرداخت: ${formatDate(t.pay.paid_at)}` : ''}
                </span>
              </div>
              <span className="amount">{formatToman(t.pay?.amount ?? 0)}</span>
              <PaymentBadge payment={t.pay} />
              <button
                className={`pay-btn ${t.pay?.status === 'paid' ? 'is-paid' : 'is-unpaid'}`}
                onClick={() => toggle(t)}
                disabled={busyId === t.id}
              >
                {t.pay?.status === 'paid' ? 'برگرداندن به پرداخت‌نشده' : 'ثبت تسویه'}
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
