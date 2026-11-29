import React from 'react';
import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import Modal from './Modal'
import Field from './Field'
import { createStudent, updateStudent, fetchInstruments } from '../services/students'
import { toPersianError } from '../services/supabase'
import { useToast } from '../context/ToastContext'
import { isValidPhone, todayISO } from '../utils/format'
import DateField from './DateField'

const EMPTY = { first_name: '', last_name: '', phone: '', start_date: '', notes: '', status: 'active' }
const newClass = () => ({ key: `new-${Date.now()}-${Math.random()}`, instrument_name: '', teacher_name: '' })

export default function StudentForm({ open, student, onClose, onSaved }) {
  const toast = useToast()
  const [values, setValues] = useState(EMPTY)
  const [classes, setClasses] = useState([newClass()])
  const [removedIds, setRemovedIds] = useState([])
  const [instruments, setInstruments] = useState([])
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    fetchInstruments().then(setInstruments).catch(() => setInstruments([]))
    setValues(student ? {
      first_name: student.first_name || '',
      last_name: student.last_name || '',
      phone: student.phone || '',
      start_date: student.start_date || '',
      notes: student.notes ?? '',
      status: student.status || 'active',
    } : { ...EMPTY, start_date: todayISO() })

    // Detached (is_active = false) classes are history only; keep them out of the form
    // so that saving the student never re-activates them.
    const existing = (student?.class_enrollments || []).filter((item) => item.is_active !== false).map((item) => ({
      id: item.id,
      is_legacy: item.is_legacy,
      termCount: item.terms?.length || 0,
      key: item.id,
      instrument_name: item.instruments?.name || '',
      teacher_name: item.teacher_name || '',
    }))
    setClasses(existing.length ? existing : [newClass()])
    setRemovedIds([])
  }, [open, student])

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }))
  const setDate = (key) => (iso) => setValues((v) => ({ ...v, [key]: iso }))
  // Saved classes are removed on save, but only if they have no term/history.
  const removeSavedClass = (item) => {
    if (item.termCount > 0) {
      toast.show('این کلاس ترم یا سابقه آموزشی دارد و قابل حذف نیست. از دکمه «جدا کردن کلاس» در صفحه هنرجو استفاده کنید.', 'error')
      return
    }
    setClasses((items) => items.filter((x) => x.key !== item.key))
    setRemovedIds((ids) => [...ids, item.id])
  }

  const updateClass = (key, field, value) => setClasses((items) => items.map((item) => item.key === key ? { ...item, [field]: value } : item))

  function validate() {
    const e = {}
    if (!values.first_name.trim()) e.first_name = 'نام را وارد کنید.'
    if (!values.last_name.trim()) e.last_name = 'نام خانوادگی را وارد کنید.'
    if (!isValidPhone(values.phone)) e.phone = 'شماره موبایل معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹).'
    if (!values.start_date) e.start_date = 'تاریخ شروع آموزش را وارد کنید.'
    if (!classes.length) e.classes = 'حداقل یک کلاس باید ثبت شود.'
    classes.forEach((item, index) => {
      const untouchedLegacy = item.id && item.is_legacy && !item.instrument_name.trim() && !item.teacher_name.trim()
      if (!untouchedLegacy && !item.instrument_name.trim()) e[`instrument-${item.key}`] = `ساز کلاس ${index + 1} را وارد کنید.`
      if (!untouchedLegacy && !item.teacher_name.trim()) e[`teacher-${item.key}`] = `نام مدرس کلاس ${index + 1} را وارد کنید.`
    })
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleSubmit(ev) {
    ev.preventDefault()
    if (!validate()) return
    setBusy(true)
    try {
      const payload = {
        ...values,
        classes: classes.map(({ id, is_legacy, instrument_name, teacher_name }) => ({ id, is_legacy, instrument_name, teacher_name })),
        removedEnrollmentIds: removedIds,
      }
      const saved = student ? await updateStudent(student.id, payload) : await createStudent(payload)
      toast.show(student ? 'اطلاعات هنرجو و کلاس‌ها ذخیره شد.' : 'هنرجو و کلاس‌های او ثبت شدند.')
      onSaved?.(saved)
      onClose()
    } catch (err) {
      toast.show(toPersianError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={student ? 'ویرایش اطلاعات هنرجو' : 'هنرجوی جدید'}
      onClose={onClose}
      footer={
        <>
          <button type="submit" form="student-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'در حال ذخیره...' : 'ذخیره'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>انصراف</button>
        </>
      }
    >
      <form id="student-form" className="form-grid" onSubmit={handleSubmit} noValidate>
        <div className="full"><h3>اطلاعات شخصی هنرجو</h3></div>
        <Field label="نام *" error={errors.first_name}>
          <input className="input" value={values.first_name} onChange={set('first_name')} />
        </Field>
        <Field label="نام خانوادگی *" error={errors.last_name}>
          <input className="input" value={values.last_name} onChange={set('last_name')} />
        </Field>
        <Field label="شماره موبایل *" error={errors.phone}>
          <input className="input" type="tel" inputMode="numeric" value={values.phone} onChange={set('phone')} />
        </Field>
        <Field label="تاریخ شروع آموزش *" error={errors.start_date}>
          <DateField value={values.start_date} onChange={setDate('start_date')} />
        </Field>
        <Field label="وضعیت">
          <select className="input" value={values.status} onChange={set('status')}>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
          </select>
        </Field>
        <Field label="توضیحات (اختیاری)" full>
          <textarea className="input" rows={3} value={values.notes} onChange={set('notes')} />
        </Field>

        <div className="full class-form-heading">
          <div><h3>کلاس‌های هنرجو</h3><p className="meta">برای هر ساز، یک کلاس مستقل با مدرس خودش ثبت کنید. ترم و جلسات بعداً در پرونده همان کلاس ثبت می‌شوند.</p></div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setClasses((items) => [...items, newClass()])}>
            <Plus size={16} /> افزودن کلاس
          </button>
        </div>

        <datalist id="instrument-options">
          {instruments.map((item) => <option key={item.id} value={item.name} />)}
        </datalist>

        {classes.map((item, index) => (
          <div className="class-form-item full" key={item.key}>
            <div className="class-form-item-head">
              <strong>کلاس {index + 1}</strong>
              {!item.id && classes.length > 1 && (
                <button type="button" className="icon-btn btn-text-danger" aria-label="حذف کلاس" onClick={() => setClasses((items) => items.filter((x) => x.key !== item.key))}>
                  <Trash2 size={16} />
                </button>
              )}
              {item.id && <span className="meta">کلاس ثبت‌شده</span>}
              {item.id && (
                <button type="button" className="icon-btn btn-text-danger" aria-label="حذف کلاس" title="حذف کلاس" onClick={() => removeSavedClass(item)}>
                  <Trash2 size={16} />
                </button>
              )}
            </div>
            <div className="form-grid">
              <Field label="نام ساز *" error={errors[`instrument-${item.key}`]}>
                <input className="input" list="instrument-options" placeholder="مثلاً گیتار، پیانو..." value={item.instrument_name} onChange={(e) => updateClass(item.key, 'instrument_name', e.target.value)} />
              </Field>
              <Field label="نام مدرس *" error={errors[`teacher-${item.key}`]}>
                <input className="input" value={item.teacher_name} onChange={(e) => updateClass(item.key, 'teacher_name', e.target.value)} placeholder="نام و نام خانوادگی مدرس" />
              </Field>
            </div>
          </div>
        ))}
        {errors.classes && <p className="field-error full">{errors.classes}</p>}
      </form>
    </Modal>
  )
}
