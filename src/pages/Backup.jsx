import React from 'react';
import { useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { exportBackup, downloadBackup, validateBackup, countRecords, importBackup } from '../services/backup'
import { toPersianError } from '../services/supabase'
import { useToast } from '../context/ToastContext'
import { faDigits, toFa } from '../utils/format'
import ConfirmModal from '../components/ConfirmModal'

const LABELS = { students: 'هنرجو', instruments: 'ساز', class_enrollments: 'کلاس', terms: 'ترم', sessions: 'جلسه', payments: 'شهریه', lesson_requests: 'درخواست', payment_submissions: 'رسید ارسالی', payment_transactions: 'تراکنش پرداخت', class_settings: 'تنظیمات پرداخت' }

export default function Backup() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState('merge')
  const [fileName, setFileName] = useState('')
  const [pending, setPending] = useState(null) // { raw, counts }
  const [errors, setErrors] = useState([])
  const [confirmOpen, setConfirmOpen] = useState(false)

  async function handleExport() {
    setBusy(true)
    try {
      const backup = await exportBackup()
      downloadBackup(backup)
      toast.show('فایل پشتیبان دانلود شد.')
    } catch (err) {
      toast.show(toPersianError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    setPending(null)
    setErrors([])
    if (!file) return
    setFileName(file.name)

    let raw
    try {
      raw = JSON.parse(await file.text())
    } catch {
      setErrors(['فایل انتخاب‌شده JSON معتبر نیست یا خراب است.'])
      return
    }
    const problems = validateBackup(raw)
    if (problems.length) {
      setErrors(problems)
      return
    }
    setPending({ raw, counts: countRecords(raw.data) })
  }

  async function handleRestore() {
    setBusy(true)
    try {
      await importBackup(pending.raw.data, mode)
      toast.show('بازیابی با موفقیت انجام شد.')
      setPending(null)
      setFileName('')
      setConfirmOpen(false)
    } catch (err) {
      toast.show(toPersianError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>پشتیبان‌گیری و بازیابی</h1>
          <p>نسخه پشتیبان را همیشه نگه دارید؛ قبل از هر بازیابی، فایل اعتبارسنجی می‌شود.</p>
        </div>
      </div>

      <section className="section">
        <h2 className="section-title">تهیه پشتیبان</h2>
        <div className="panel">
          <p>هنرجویان، کلاس‌ها، ترم‌ها، جلسات، شهریه‌ها، درخواست‌ها، رسیدهای ارسالی، تراکنش‌ها و تنظیمات پرداخت در یک فایل JSON ذخیره می‌شوند.</p>
          <p className="meta">توجه: فایل JSON اطلاعات و مسیر رسیدها را نگه می‌دارد؛ خود فایل‌های تصویری و PDF رسیدها در فضای ذخیره‌سازی Supabase جداگانه هستند و داخل این پشتیبان قرار نمی‌گیرند.</p>
          <button className="btn btn-primary" onClick={handleExport} disabled={busy}>
            <Download size={18} /> دانلود پشتیبان
          </button>
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">بازیابی از پشتیبان</h2>
        <div className="panel">
          <fieldset className="mode-group">
            <legend>روش بازیابی</legend>
            <label className="radio">
              <input type="radio" name="mode" value="merge" checked={mode === 'merge'} onChange={() => setMode('merge')} />
              <span>
                <strong>افزودن به اطلاعات موجود</strong>
                <small className="meta">رکوردهای جدید اضافه می‌شوند و اطلاعات فعلی دست‌نخورده می‌ماند.</small>
              </span>
            </label>
            <label className="radio">
              <input type="radio" name="mode" value="replace" checked={mode === 'replace'} onChange={() => setMode('replace')} />
              <span>
                <strong>جایگزینی کامل</strong>
                <small className="meta">تمام اطلاعات فعلی حذف و با نسخه پشتیبان جایگزین می‌شود.</small>
              </span>
            </label>
          </fieldset>

          <label className="file-pick">
            <Upload size={18} />
            <span>{fileName || 'انتخاب فایل پشتیبان (.json)'}</span>
            <input type="file" accept="application/json,.json" onChange={handleFile} hidden />
          </label>

          {errors.length > 0 && (
            <div className="notice notice-error" role="alert">
              <strong>فایل پذیرفته نشد:</strong>
              <ul>
                {errors.map((msg) => <li key={msg}>{msg}</li>)}
              </ul>
            </div>
          )}

          {pending && (
            <div className="preview">
              <p>فایل معتبر است. محتوای آن:</p>
              <ul className="preview-counts">
                {Object.entries(pending.counts).map(([k, n]) => (
                  <li key={k}>{toFa(n)} {LABELS[k]}</li>
                ))}
              </ul>
              <button className={`btn ${mode === 'replace' ? 'btn-danger' : 'btn-primary'}`} onClick={() => setConfirmOpen(true)} disabled={busy}>
                شروع بازیابی
              </button>
            </div>
          )}
        </div>
      </section>

      <ConfirmModal
        open={confirmOpen}
        title="تأیید بازیابی"
        text={
          mode === 'replace'
            ? 'تمام اطلاعات فعلی برنامه حذف و با نسخه پشتیبان جایگزین می‌شود. آیا مطمئن هستید؟'
            : 'اطلاعات پشتیبان به داده‌های فعلی اضافه می‌شود. رکوردهای تکراری ثبت نمی‌شوند.'
        }
        confirmLabel={mode === 'replace' ? 'جایگزین کن' : 'افزودن کن'}
        danger={mode === 'replace'}
        busy={busy}
        onConfirm={handleRestore}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
