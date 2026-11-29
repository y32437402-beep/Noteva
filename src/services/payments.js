import { db } from './supabase'
import { todayISO } from '../utils/format'

export async function setPaymentStatus(termId, amount, status) {
  const { error } = await db()
    .from('payments')
    .upsert(
      { term_id: termId, amount, status, paid_at: status === 'paid' ? todayISO() : null },
      { onConflict: 'term_id' },
    )
  if (error) throw error
}

/** تغییر مبلغ شهریه بدون تغییر وضعیت پرداخت */
export async function upsertPaymentAmount(termId, amount) {
  const { error } = await db()
    .from('payments')
    .upsert({ term_id: termId, amount }, { onConflict: 'term_id' })
  if (error) throw error
}
