import React from 'react';
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Loading from '../components/Loading'
import './Login.css'

export default function Login() {
  const { session, role, loading, signIn } = useAuth()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [justSignedIn, setJustSignedIn] = useState(false)

  // A leftover session from an account that has no panel access must not lock this page:
  // only redirect when the role is valid, or right after a successful sign-in (so the home
  // route can show the exact access message). Otherwise the user can sign in with another account.
  const hasPanelAccess = role === 'admin' || role === 'student'
  if (session && (justSignedIn || hasPanelAccess)) {
    return loading ? <Loading /> : <Navigate to="/" replace />
  }

  async function handleSubmit(e) {
    e.preventDefault()

    setError('')
    setMessage('')

    if (!identifier.trim() || !password) {
      setError('ایمیل یا شماره موبایل و رمز عبور را وارد کنید.')
      return
    }

    setBusy(true)

    try {
      const { error: authError } = await signIn(
        identifier.trim(),
        password
      )

      if (authError) {
        setError('اطلاعات صحیح نمیباشد ، اینترنت خود را چک کنید و با دقت وارد کنید')
      } else {
        setJustSignedIn(true)
      }
    } catch {
      setError('خطایی هنگام ورود رخ داد. دوباره تلاش کنید.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-page">

      <Link to="/" className="login-back-home">
        بازگشت به صفحه اصلی
      </Link>

      <div className="login-container">

        <div className="login-heading">
          ورود به حساب کاربری
        </div>

        <form className="login-form" onSubmit={handleSubmit}>

          <input
            className="login-input"
            type="text"
            name="identifier"
            placeholder="ایمیل یا شماره موبایل (مثلاً ۰۹۱۲...)"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            dir="auto"
            disabled={busy}
            required
          />

          <input
            className="login-input"
            type="password"
            name="password"
            placeholder="رمز عبور"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            dir="ltr"
            disabled={busy}
            required
          />

          <button
            type="button"
            className="login-forgot"
            onClick={() => setMessage('برای بازیابی رمز عبور، با استاد آموزشگاه تماس بگیرید.')}
          >
            رمز عبور خود را فراموش کرده‌اید؟
          </button>

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          {message && (
            <div className="login-message" role="status">
              {message}
            </div>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={busy}
          >
            {busy ? 'در حال ورود...' : 'ورود'}
          </button>

        </form>

        <div className="login-account-container">
          <span className="login-account-title">
            ورود استاد و هنرجو از همین بخش انجام می‌شود.
          </span>
        </div>

        <div className="login-agreement">
          <Link to="/about">
            درباره سامانه و راهنمای استفاده
          </Link>
        </div>

      </div>
    </main>
  )
}