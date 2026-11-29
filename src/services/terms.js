import { db } from './supabase'
import { toAmount, toInt } from '../utils/format'
import { syncSessionCount } from './sessions'
import { upsertPaymentAmount } from './payments'

export async function fetchAllTerms() {
  const { data, error } = await db()
    .from('terms')
    .select('*, students(id, first_name, last_name), class_enrollments(id,teacher_name,instruments(name)), sessions(held), payments(id, amount, status, paid_at)')
    .order('term_number', { ascending: false })
  if (error) throw error
  return data
}

function toTermPayload(v) {
  return {
    term_number: toInt(v.term_number),
    title: v.title?.trim() || null,
    start_date: v.start_date,
    end_date: v.end_date || null,
    total_sessions: toInt(v.total_sessions),
    status: v.status,
  }
}

/** Creates a term within one class enrollment, retaining student_id for portal compatibility. */
export async function createTerm(enrollmentId, studentId, values) {
  const client = db()
  const { data: term, error } = await client
    .from('terms')
    .insert({
      ...toTermPayload(values),
      student_id: studentId,
      enrollment_id: enrollmentId || null,
    })
    .select()
    .single()
  if (error) throw error

  try {
    const rows = Array.from({ length: term.total_sessions }, (_, i) => ({
      term_id: term.id,
      session_number: i + 1,
      held: false,
    }))
    const { error: sErr } = await client.from('sessions').insert(rows)
    if (sErr) throw sErr

    const { error: pErr } = await client
      .from('payments')
      .insert({ term_id: term.id, amount: toAmount(values.fee), status: 'unpaid' })
    if (pErr) throw pErr
  } catch (err) {
    await client.from('terms').delete().eq('id', term.id)
    throw err
  }
  return term
}

export async function updateTerm(termId, values) {
  await syncSessionCount(termId, toInt(values.total_sessions))
  const { error } = await db().from('terms').update(toTermPayload(values)).eq('id', termId)
  if (error) throw error
  await upsertPaymentAmount(termId, toAmount(values.fee))
}

export async function deleteTerm(termId) {
  const { error } = await db().from('terms').delete().eq('id', termId)
  if (error) throw error
}
