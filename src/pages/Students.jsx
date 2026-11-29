import React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Plus, Search, UserRound } from 'lucide-react'
import { fetchStudentsOverview } from '../services/students'
import { toPersianError } from '../services/supabase'
import { faDigits, fullName, normalizeDigits, toFa } from '../utils/format'
import StudentForm from '../components/StudentForm'
import EmptyState from '../components/EmptyState'
import Loading from '../components/Loading'
import Notice from '../components/Notice'
import './Students.css'

const STATUS_FILTERS = [
  { key: 'all', label: 'همه' },
  { key: 'active', label: 'فعال' },
  { key: 'inactive', label: 'غیرفعال' },
]

function classNames(student) {
  return (student.class_enrollments || [])
    .map((c) => c.instruments?.name)
    .filter(Boolean)
}

export default function Students() {
  const [students, setStudents] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [instrumentFilter, setInstrumentFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)

  const load = useCallback(async () => {
    try {
      setStudents(await fetchStudentsOverview())
      setError('')
    } catch (e) {
      setError(toPersianError(e))
    }
  }, [])

  useEffect(() => { load() }, [load])

  const instruments = useMemo(() => {
    const map = new Map()
    ;(students || []).forEach((s) => (s.class_enrollments || []).forEach((c) => {
      if (c.instruments?.id) map.set(c.instruments.id, c.instruments.name)
    }))
    return [...map.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'fa'))
  }, [students])

  const visible = useMemo(() => {
    if (!students) return []
    const q = normalizeDigits(query).trim().toLowerCase()
    return students.filter((s) => {
      const classes = s.class_enrollments || []
      const statusMatch = filter === 'all' || s.status === filter
      const instrumentMatch = instrumentFilter === 'all' || classes.some((c) => c.instrument_id === instrumentFilter || c.instruments?.id === instrumentFilter)
      const searchMatch = !q || fullName(s).toLowerCase().includes(q) ||
        normalizeDigits(s.phone || '').includes(q) ||
        classNames(s).some((name) => name.toLowerCase().includes(q))
      return statusMatch && instrumentMatch && searchMatch
    })
  }, [students, query, filter, instrumentFilter])

  return (
    <div className="students-page">
      <div className="students-page-head">
        <div><h1>هنرجویان</h1>{students && <p>{toFa(students.length)} هنرجو ثبت شده</p>}</div>
        <button className="students-add-btn" onClick={() => setFormOpen(true)}><Plus size={19} /><span>هنرجوی جدید</span></button>
      </div>

      <div className="students-toolbar">
        <div className="students-search">
          <Search size={19} className="students-search-icon" />
          <input id="students-search-input" type="text" placeholder=" " value={query} onChange={(e) => setQuery(e.target.value)} />
          <label htmlFor="students-search-input">جست‌وجو با نام، موبایل یا ساز</label>
        </div>
        <div className="students-filters" role="tablist" aria-label="فیلتر وضعیت هنرجویان">
          {STATUS_FILTERS.map((f) => <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} className={filter === f.key ? 'selected' : ''} onClick={() => setFilter(f.key)}><span className="students-radio-dot" />{f.label}</button>)}
        </div>
      </div>

      {instruments.length > 0 && (
        <div className="students-instrument-filters" aria-label="فیلتر ساز">
          <button type="button" className={instrumentFilter === 'all' ? 'selected' : ''} onClick={() => setInstrumentFilter('all')}>همه سازها</button>
          {instruments.map((item) => <button type="button" key={item.id} className={instrumentFilter === item.id ? 'selected' : ''} onClick={() => setInstrumentFilter(item.id)}>{item.name}</button>)}
        </div>
      )}

      {error && <Notice message={error} onRetry={load} />}
      {!students && !error && <Loading />}
      {students && visible.length === 0 && <EmptyState title={students.length ? 'هنرجویی با این مشخصات پیدا نشد' : 'هنوز هنرجویی ثبت نشده است'} text={students.length ? 'جست‌وجو یا فیلتر را تغییر دهید.' : 'با دکمه «هنرجوی جدید» شروع کنید.'} />}

      {visible.length > 0 && <div className="students-grid">
        {visible.map((s) => {
          const classes = s.class_enrollments || []
          const destination = classes.length === 1 ? `/students/${s.id}/classes/${classes[0].id}` : `/students/${s.id}`
          return <Link key={s.id} to={destination} className="students-card">
            <div className="students-card-top">
              <div className="students-card-avatar"><UserRound size={27} strokeWidth={1.8} /></div>
              <span className={`students-status ${s.status === 'active' ? 'is-active' : 'is-inactive'}`}><span className="students-status-dot" />{s.status === 'active' ? 'فعال' : 'غیرفعال'}</span>
            </div>
            <div className="students-card-content">
              <strong className="students-card-name">{fullName(s)}</strong>
              <span className="students-card-phone" dir="ltr">{faDigits(s.phone)}</span>
              {classes.length > 0 && <div className="students-card-instruments">{classes.map((c) => <span key={c.id}>{c.instruments?.name || 'ساز ثبت‌نشده'}</span>)}</div>}
              <div className="students-card-bottom"><span>{classes.length > 1 ? 'انتخاب کلاس' : 'مشاهده پرونده'}</span><ArrowLeft size={17} /></div>
            </div>
          </Link>
        })}
      </div>}

      <StudentForm open={formOpen} onClose={() => setFormOpen(false)} onSaved={load} />
    </div>
  )
}
