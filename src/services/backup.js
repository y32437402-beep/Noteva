import { db } from './supabase'
import { todayISO } from '../utils/format'

const APP_ID = 'guitar-class-manager'
const SCHEMA_VERSION = 3
const CORE_TABLES = ['students', 'instruments', 'class_enrollments', 'terms', 'sessions', 'payments']
const PORTAL_TABLES = ['lesson_requests', 'payment_submissions', 'payment_transactions', 'class_settings']
const TABLES = [...CORE_TABLES, ...PORTAL_TABLES]

const REQUIRED = {
  students: ['id', 'first_name', 'last_name', 'phone', 'start_date', 'status'],
  instruments: ['id', 'name', 'normalized_name'],
  class_enrollments: ['id', 'student_id'],
  terms: ['id', 'student_id', 'term_number', 'start_date', 'total_sessions', 'status'],
  sessions: ['id', 'term_id', 'session_number', 'held'],
  payments: ['id', 'term_id', 'amount', 'status'],
  lesson_requests: ['id', 'student_id', 'request_type', 'message', 'status'],
  payment_submissions: ['id', 'student_id', 'term_id', 'amount', 'status'],
  payment_transactions: ['id', 'term_id', 'amount', 'method'],
  class_settings: ['id'],
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function exportBackup() {
  const client = db()
  const data = {}
  for (const table of TABLES) {
    const { data: rows, error } = await client.from(table).select('*')
    if (error) throw error
    data[table] = rows || []
  }
  return { app: APP_ID, schema_version: SCHEMA_VERSION, exported_at: new Date().toISOString(), data }
}

export function downloadBackup(backup) {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `guitar-backup-${todayISO()}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/** Supports current v3 backups and older v1/v2 files. */
export function validateBackup(raw) {
  const errors = []
  if (!raw || typeof raw !== 'object') return ['فایل معتبر نیست.']
  if (raw.app !== APP_ID) errors.push('این فایل، پشتیبان همین برنامه نیست.')
  if (![1, 2, 3].includes(raw.schema_version)) errors.push(`نسخه پشتیبان (${raw.schema_version ?? 'نامشخص'}) با این برنامه سازگار نیست.`)
  if (!raw.data || typeof raw.data !== 'object') return [...errors, 'بخش داده‌ها در فایل وجود ندارد.']

  const data = raw.data
  const requiredTables = raw.schema_version === 1
    ? ['students', 'terms', 'sessions', 'payments']
    : CORE_TABLES
  const tablesToCheck = [...requiredTables]
  if (raw.schema_version >= 3) {
    tablesToCheck.push(...PORTAL_TABLES)
  }
  const ids = {}

  for (const table of tablesToCheck) {
    const rows = data[table]
    if (!Array.isArray(rows)) {
      errors.push(`جدول ${table} در فایل وجود ندارد یا ساختار آن معتبر نیست.`)
      continue
    }
    ids[table] = new Set()
    rows.forEach((row, i) => {
      const missing = (REQUIRED[table] || []).filter((k) => row?.[k] === undefined || row?.[k] === null)
      if (missing.length) errors.push(`${table} ردیف ${i + 1}: فیلدهای ${missing.join('، ')} خالی هستند.`)
      if (table !== 'class_settings') {
        if (!UUID.test(row?.id ?? '')) errors.push(`${table} ردیف ${i + 1}: شناسه معتبر نیست.`)
        else ids[table].add(row.id)
      }
    })
  }

  if (!errors.length) {
    data.terms.forEach((t, i) => {
      if (!ids.students.has(t.student_id)) errors.push(`ترم ردیف ${i + 1} به هنرجویی در فایل اشاره نمی‌کند.`)
      if (t.enrollment_id && ids.class_enrollments && !ids.class_enrollments.has(t.enrollment_id)) errors.push(`ترم ردیف ${i + 1} به کلاس موجود در فایل اشاره نمی‌کند.`)
    })
    data.sessions.forEach((s, i) => { if (!ids.terms.has(s.term_id)) errors.push(`جلسه ردیف ${i + 1} به ترمی در فایل اشاره نمی‌کند.`) })
    data.payments.forEach((p, i) => { if (!ids.terms.has(p.term_id)) errors.push(`پرداخت ردیف ${i + 1} به ترمی در فایل اشاره نمی‌کند.`) })
    if (Array.isArray(data.class_enrollments)) data.class_enrollments.forEach((c, i) => {
      if (!ids.students.has(c.student_id)) errors.push(`کلاس ردیف ${i + 1} به هنرجویی در فایل اشاره نمی‌کند.`)
      if (c.instrument_id && ids.instruments && !ids.instruments.has(c.instrument_id)) errors.push(`کلاس ردیف ${i + 1} به ساز موجود در فایل اشاره نمی‌کند.`)
    })
    ;(data.lesson_requests || []).forEach((r, i) => {
      if (!ids.students.has(r.student_id)) errors.push(`درخواست ردیف ${i + 1} به هنرجویی در فایل اشاره نمی‌کند.`)
      if (r.term_id && !ids.terms.has(r.term_id)) errors.push(`درخواست ردیف ${i + 1} به ترمی در فایل اشاره نمی‌کند.`)
    })
    ;(data.payment_submissions || []).forEach((r, i) => {
      if (!ids.students.has(r.student_id)) errors.push(`رسید ردیف ${i + 1} به هنرجویی در فایل اشاره نمی‌کند.`)
      if (!ids.terms.has(r.term_id)) errors.push(`رسید ردیف ${i + 1} به ترمی در فایل اشاره نمی‌کند.`)
    })
    ;(data.payment_transactions || []).forEach((r, i) => {
      if (!ids.terms.has(r.term_id)) errors.push(`تراکنش ردیف ${i + 1} به ترمی در فایل اشاره نمی‌کند.`)
    })
  }
  return errors.slice(0, 12)
}

export function countRecords(data) {
  return Object.fromEntries(TABLES.map((table) => [
    table,
    Array.isArray(data?.[table]) ? data[table].length : (data?.[table] ? 1 : 0),
  ]))
}

export async function importBackup(data, mode) {
  const { error } = await db().rpc('restore_backup', { payload: data, mode })
  if (error) throw error
}
