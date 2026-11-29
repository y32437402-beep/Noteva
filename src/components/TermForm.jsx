import React from 'react';
import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import Modal from './Modal'
import Field from './Field'
import ConfirmModal from './ConfirmModal'
import { createTerm, deleteTerm, updateTerm } from '../services/terms'
import { toPersianError } from '../services/supabase'
import { useToast } from '../context/ToastContext'
import { toAmount, toInt, todayISO } from '../utils/format'
import { paymentOf } from '../utils/terms'
import DateField from './DateField'

export default function TermForm({ open, studentId, enrollmentId, term, nextNumber, onClose, onSaved }) {
  const toast = useToast()
  const [v, setV] = useState({})
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    setV(
      term
        ? {
            term_number: String(term.term_number),
            title: term.title ?? '',
            start_date: term.start_date,
            end_date: term.end_date ?? '',
            total_sessions: String(term.total_sessions),
            fee: String(paymentOf(term)?.amount ?? 0),
            status: term.status,
          }
        : {
            term_number: String(nextNumber ?? 1),
            title: '',
            start_date: todayISO(),
            end_date: '',
            total_sessions: '8',
            fee: '',
            status: 'in_progress',
          },
    )
  }, [open, term, nextNumber])

  const set = (key) => (e) => setV((prev) => ({ ...prev, [key]: e.target.value }))
  const setDate = (key) => (iso) => setV((prev) => ({ ...prev, [key]: iso }))

  function validate() {
    const e = {}
    const num = toInt(v.term_number)
    if (!(Number.isInteger(num) && num > 0)) e.term_number = 'شماره ترم باید عدد مثبت باشد.'
    if (!v.start_date) e.start_date = 'تاریخ شروع ترم را وارد کنید.'
    if (v.end_date && v.start_date && v.end_date < v.start_date) {
      e.end_date = 'تاریخ پایان نباید قبل از تاریخ شروع باشد.'
    }
    const total = toInt(v.total_sessions)
    if (!(Number.isInteger(total) && total >= 1 && total <= 100)) {
      e.total_sessions = 'تعداد جلسات باید بین ۱ تا ۱۰۰ باشد.'
    }
    if (Number.isNaN(toAmount(v.fee))) e.fee = 'مبلغ شهریه را به عدد وارد کنید.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleSubmit(ev) {
    ev.preventDefault()
    if (!validate()) return
    setBusy(true)
    try {
      if (term) await updateTerm(term.id, v)
      else await createTerm(enrollmentId, studentId, v)
      toast.show(term ? 'ترم ذخیره شد.' : 'ترم جدید ثبت شد.')
      onSaved?.()
      onClose()
    } catch (err) {
      toast.show(toPersianError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    setBusy(true)
    try {
      await deleteTerm(term.id)
      toast.show('ترم حذف شد.')
      setConfirmDel(false)
      onSaved?.()
      onClose()
    } catch (err) {
      toast.show(toPersianError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Modal
        open={open}
        title={term ? 'ویرایش ترم' : 'ثبت ترم جدید'}
        onClose={onClose}
        footer={
          <>
            <button type="submit" form="term-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'در حال ذخیره...' : 'ذخیره'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
              انصراف
            </button>
            {term && (
              <button
                type="button"
                className="btn btn-ghost btn-text-danger end"
                onClick={() => setConfirmDel(true)}
                disabled={busy}
              >
                <Trash2 size={16} /> حذف ترم
              </button>
            )}
          </>
        }
      >
        <form id="term-form" className="form-grid" onSubmit={handleSubmit} noValidate>
          <Field label="شماره ترم *" error={errors.term_number}>
            <input className="input" inputMode="numeric" value={v.term_number ?? ''} onChange={set('term_number')} />
          </Field>
          <Field label="عنوان ترم (اختیاری)">
            <input className="input" value={v.title ?? ''} onChange={set('title')} />
          </Field>
          <Field label="تاریخ شروع *" error={errors.start_date}>
            <DateField value={v.start_date} onChange={setDate('start_date')} />
          </Field>
          <Field label="تاریخ پایان (اختیاری)" error={errors.end_date}>
            <DateField value={v.end_date} onChange={setDate('end_date')} />
          </Field>
          <Field label="تعداد کل جلسات *" error={errors.total_sessions}>
            <input className="input" inputMode="numeric" value={v.total_sessions ?? ''} onChange={set('total_sessions')} />
          </Field>
          <Field label="مبلغ شهریه (تومان) *" error={errors.fee}>
            <input className="input" inputMode="numeric" value={v.fee ?? ''} onChange={set('fee')} />
          </Field>
          <Field label="وضعیت ترم">
            <select className="input" value={v.status ?? 'in_progress'} onChange={set('status')}>
              <option value="in_progress">در حال برگزاری</option>
              <option value="completed">تکمیل‌شده</option>
            </select>
          </Field>
        </form>
      </Modal>

      <ConfirmModal
        open={confirmDel}
        title="حذف ترم"
        text="این ترم همراه با جلسات و اطلاعات پرداخت آن حذف می‌شود. ترم‌های دیگر این هنرجو تغییری نمی‌کنند."
        confirmLabel="حذف ترم"
        danger
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDel(false)}
      />
    </>
  )
}
