import React from 'react';
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchAllTerms } from '../services/terms'
import { toPersianError } from '../services/supabase'
import { faDigits, fullName, formatDate } from '../utils/format'
import { paymentOf, sessionStats } from '../utils/terms'
import Loading from '../components/Loading'
import Notice from '../components/Notice'
import EmptyState from '../components/EmptyState'
import PaymentBadge from '../components/PaymentBadge'

const FILTERS = [
  { key: 'in_progress', label: 'در حال برگزاری' },
  { key: 'completed', label: 'تکمیل‌شده' },
  { key: 'all', label: 'همه' },
]

export default function Terms() {
  const [terms, setTerms] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('in_progress')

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

  const list = (terms ?? []).filter((t) => filter === 'all' || t.status === filter)

  return (
    <>
      <div className="page-head">
        <div>
          <h1>ترم‌ها و جلسات</h1>
          <p>پیشرفت ترم‌ها؛ برای ثبت جلسات و پرداخت، روی هنرجو کلیک کنید.</p>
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

      {error && <Notice message={error} onRetry={load} />}
      {!terms && !error && <Loading />}
      {terms && list.length === 0 && <EmptyState title="ترمی در این بخش نیست" text="ترم‌ها را از صفحه هر هنرجو ثبت کنید." />}

      {list.length > 0 && (
        <div className="list">
          {list.map((t) => {
            const st = sessionStats(t)
            return (
              <Link key={t.id} to={t.class_enrollments?.id ? `/students/${t.students?.id}/classes/${t.class_enrollments.id}` : `/students/${t.students?.id}`} className="row">
                <div className="row-main">
                  <strong>{t.students ? fullName(t.students) : '—'}</strong>
                  <span className="meta">
                    {t.title || `ترم ${faDigits(t.term_number)}`} · {t.class_enrollments?.instruments?.name || 'کلاس'} · شروع {formatDate(t.start_date)}
                  </span>
                </div>
                <div className="mini-progress">
                  <span className="meta">
                    {faDigits(st.held)} از {faDigits(st.total)} جلسه
                  </span>
                  <div className="bar">
                    <span style={{ width: `${st.percent}%` }} />
                  </div>
                </div>
                <PaymentBadge payment={paymentOf(t)} />
              </Link>
            )
          })}
        </div>
      )}
    </>
  )
}
