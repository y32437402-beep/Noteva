import React from 'react';
export default function SetupRequired() {
  return (
    <div className="login-page">
      <div className="login-card setup-card">
        <h1>اتصال به Supabase تنظیم نشده است</h1>
        <p>برای اجرای برنامه، باید فایل <code dir="ltr">.env</code> را در ریشه پروژه بسازید:</p>
        <ol>
          <li>فایل <code dir="ltr">.env.example</code> را کپی کنید و نام کپی را <code dir="ltr">.env</code> بگذارید.</li>
          <li>در داشبورد Supabase به Project Settings &gt; API بروید.</li>
          <li>مقدار Project URL را در <code dir="ltr">VITE_SUPABASE_URL</code> و کلید <code dir="ltr">anon public</code> را در <code dir="ltr">VITE_SUPABASE_ANON_KEY</code> قرار دهید.</li>
          <li>سرور را دوباره اجرا کنید: <code dir="ltr">npm run dev</code></li>
        </ol>
        <p className="meta">هرگز کلید service_role را در این پروژه قرار ندهید.</p>
      </div>
    </div>
  )
}
