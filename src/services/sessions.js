import { db } from './supabase'
import { todayISO } from '../utils/format'

export async function setSessionHeld(session, held) {
  const payload = { held }
  if (held && !session.session_date) payload.session_date = todayISO()
  const { error } = await db().from('sessions').update(payload).eq('id', session.id)
  if (error) throw error
}

export async function updateSession(id, patch) {
  const { error } = await db().from('sessions').update(patch).eq('id', id)
  if (error) throw error
}

/** تنظیم تعداد جلسات یک ترم؛ جلسات برگزارشده حذف نمی‌شوند */
export async function syncSessionCount(termId, total) {
  const client = db()
  const { data: existing, error } = await client
    .from('sessions')
    .select('id, session_number, held')
    .eq('term_id', termId)
  if (error) throw error

  const have = new Set(existing.map((s) => s.session_number))
  const missing = []
  for (let n = 1; n <= total; n++) {
    if (!have.has(n)) missing.push({ term_id: termId, session_number: n, held: false })
  }

  const extra = existing.filter((s) => s.session_number > total)
  if (extra.some((s) => s.held)) {
    throw new Error('جلسات برگزارشده‌ای بیشتر از تعداد جدید وجود دارد. ابتدا علامت برگزاری آن‌ها را بردارید.')
  }
  if (extra.length) {
    const { error: dErr } = await client.from('sessions').delete().in('id', extra.map((s) => s.id))
    if (dErr) throw dErr
  }
  if (missing.length) {
    const { error: iErr } = await client.from('sessions').insert(missing)
    if (iErr) throw iErr
  }
}
