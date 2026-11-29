import React from 'react';
import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="login-page">
      <div className="login-card" style={{ textAlign: 'center' }}>
        <h1>صفحه پیدا نشد</h1>
        <p className="meta">نشانی واردشده معتبر نیست.</p>
        <Link to="/" className="btn btn-primary">بازگشت به داشبورد</Link>
      </div>
    </div>
  )
}
