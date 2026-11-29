/** آمار جلسات یک ترم */
export function sessionStats(term) {
  const sessions = term.sessions ?? []
  const held = sessions.filter((s) => s.held).length
  const total = term.total_sessions ?? 0
  const percent = total ? Math.round((held / total) * 100) : 0
  return { held, total, remaining: Math.max(total - held, 0), percent }
}

/** پرداخت مربوط به ترم (هر ترم یک رکورد پرداخت دارد) */
export const paymentOf = (term) => {
  const p = Array.isArray(term.payments) ? term.payments[0] : term.payments
  return p ?? null
}

/** ترم جاری: آخرین ترمی که در حال برگزاری است */
export const currentTerm = (terms = []) =>
  terms
    .filter((t) => t.status === 'in_progress')
    .sort((a, b) => b.term_number - a.term_number)[0] ?? null
