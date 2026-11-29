
import React from 'react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CreditCard, LogOut, ShieldCheck, Smartphone } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { db, supabase, toPersianError } from '../services/supabase'
import { useToast } from '../context/ToastContext'

export default function Settings() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  const [busy, setBusy] = useState(false)
  const [adminPhone, setAdminPhone] = useState(user?.phone || '')

  const [paymentInfo, setPaymentInfo] = useState({
    card_number: '',
    account_holder: '',
    payment_instructions: '',
    telegram_contact: '',
    rubika_contact: '',
  })

  useEffect(() => {
    let active = true

    async function loadPaymentInfo() {
      try {
        const { data, error } = await db()
          .from('class_settings')
          .select('*')
          .eq('id', 1)
          .maybeSingle()

        if (error) throw error

        if (data && active) {
          setPaymentInfo({
            card_number: data.card_number || '',
            account_holder: data.account_holder || '',
            payment_instructions: data.payment_instructions || '',
            telegram_contact: data.telegram_contact || '',
            rubika_contact: data.rubika_contact || '',
          })
        }
      } catch (err) {
        if (active) toast.show(toPersianError(err), 'error')
      }
    }

    loadPaymentInfo()

    return () => {
      active = false
    }
  }, [])

  async function savePaymentInfo(e) {
    e.preventDefault()
    setBusy(true)

    try {
      const { error } = await db()
        .from('class_settings')
        .upsert({
          id: 1,
          ...paymentInfo,
          updated_at: new Date().toISOString(),
        })

      if (error) throw error

      toast.show('اطلاعات پرداخت ذخیره شد.')
    } catch (err) {
      toast.show(toPersianError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function saveAdminPhone(e) {
    e.preventDefault()

    if (!adminPhone.trim()) {
      toast.show('لطفاً شماره موبایل را وارد کنید.', 'error')
      return
    }

    setBusy(true)

    try {
      const { data, error } = await supabase.functions.invoke(
        'manage-student-account',
        {
          body: {
            action: 'set-admin-phone',
            phone: adminPhone.trim(),
          },
          headers: {
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
        }
      )

      if (error) throw error
      if (data?.error) throw new Error(data.error)
      if (!data?.success) {
        throw new Error('ثبت شماره موبایل با موفقیت انجام نشد.')
      }

      toast.show(
        'شماره موبایل مدیر با موفقیت ثبت شد. از این پس می‌توانید با شماره و رمز عبور فعلی وارد شوید.'
      )
    } catch (err) {
      toast.show(toPersianError(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleLogout() {
    setBusy(true)

    try {
      const { error } = await signOut()
      if (error) throw error

      navigate('/login', { replace: true })
    } catch (err) {
      toast.show(toPersianError(err), 'error')
      setBusy(false)
    }
  }

  function updatePaymentInfo(field, value) {
    setPaymentInfo(previous => ({
      ...previous,
      [field]: value,
    }))
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>تنظیمات و خروج</h1>
        </div>
      </div>

      {/* حساب مدیر */}
      <section className="section">
        <h2 className="section-title">
          <ShieldCheck size={18} />
          حساب مدیر
        </h2>

        <div className="panel">
          <p className="meta">
            <ShieldCheck size={15} />
            ایمیل حساب:
            <span dir="ltr">{user?.email ?? '—'}</span>
          </p>

          <form className="form-grid" onSubmit={saveAdminPhone}>
            <label className="field full">
              <span>
                <Smartphone size={15} />
                شماره موبایل برای ورود مدیر
              </span>

              <input
                className="input"
                type="tel"
                inputMode="numeric"
                dir="ltr"
                placeholder="09123456789"
                value={adminPhone}
                onChange={e => setAdminPhone(e.target.value)}
                required
              />
            </label>

            <div className="full">
              <p className="meta">
                با ثبت شماره موبایل، می‌توانید در صفحه ورود به‌جای ایمیل،
                از شماره موبایل و همان رمز عبور فعلی استفاده کنید.
              </p>

              <button
                className="btn btn-primary"
                type="submit"
                disabled={busy}
              >
                <Smartphone size={17} />
                {busy ? 'در حال ثبت...' : 'ثبت شماره ورود مدیر'}
              </button>
            </div>
          </form>

          <button
            className="btn btn-ghost"
            type="button"
            onClick={handleLogout}
            disabled={busy}
          >
            <LogOut size={18} />
            خروج از حساب
          </button>
        </div>
      </section>

      {/* اطلاعات پرداخت */}
      <section className="section">
        <h2 className="section-title">
          <CreditCard size={18} />
          اطلاعات پرداخت هنرجویان
        </h2>

        <div className="panel">
          <form className="form-grid" onSubmit={savePaymentInfo}>
            <label className="field">
              <span>شماره کارت</span>
              <input
                className="input"
                dir="ltr"
                value={paymentInfo.card_number}
                onChange={e =>
                  updatePaymentInfo('card_number', e.target.value)
                }
              />
            </label>

            <label className="field">
              <span>نام صاحب حساب</span>
              <input
                className="input"
                value={paymentInfo.account_holder}
                onChange={e =>
                  updatePaymentInfo('account_holder', e.target.value)
                }
              />
            </label>

            <label className="field">
              <span>شناسه / آیدی تلگرام</span>
              <input
                className="input"
                dir="ltr"
                value={paymentInfo.telegram_contact}
                onChange={e =>
                  updatePaymentInfo('telegram_contact', e.target.value)
                }
              />
            </label>

            <label className="field">
              <span>شناسه / آیدی روبیکا</span>
              <input
                className="input"
                dir="ltr"
                value={paymentInfo.rubika_contact}
                onChange={e =>
                  updatePaymentInfo('rubika_contact', e.target.value)
                }
              />
            </label>

            <label className="field full">
              <span>توضیحات پرداخت</span>
              <textarea
                className="input"
                rows="3"
                value={paymentInfo.payment_instructions}
                onChange={e =>
                  updatePaymentInfo('payment_instructions', e.target.value)
                }
              />
            </label>

            <div className="full">
              <button
                className="btn btn-primary"
                type="submit"
                disabled={busy}
              >
                {busy ? 'در حال ذخیره...' : 'ذخیره اطلاعات پرداخت'}
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* نصب روی موبایل */}
      <section className="section">
        <h2 className="section-title">نصب روی موبایل</h2>

        <div className="panel">
          <p>
            در اندروید با Chrome، گزینه «Add to Home screen» یا «نصب
            برنامه» را انتخاب کنید. در iPhone با Safari، دکمه
            اشتراک‌گذاری و سپس «Add to Home Screen» را بزنید.
          </p>
        </div>
      </section>
    </>
  )
}
