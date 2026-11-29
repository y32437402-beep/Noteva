import React from 'react';
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  CircleDollarSign,
  DatabaseBackup,
  FileCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import './Layout.css'

const NAV = [
  { to: '/admin', label: 'داشبورد', icon: LayoutDashboard, end: true },
  { to: '/students', label: 'هنرجویان', icon: Users },
  { to: '/terms', label: 'ترم‌ها و جلسات', icon: BookOpen },
  { to: '/payments', label: 'شهریه‌ها', icon: Wallet },
  { to: '/payment-review', label: 'بررسی رسیدها', icon: FileCheck },
  { to: '/manual-payment', label: 'ثبت پرداخت حضوری', icon: CircleDollarSign },
  { to: '/requests', label: 'درخواست هنرجویان', icon: ClipboardList },
  { to: '/backup', label: 'پشتیبان‌گیری', icon: DatabaseBackup },
  { to: '/settings', label: 'تنظیمات', icon: Settings },
]

export default function Layout() {
  const [open, setOpen] = useState(false)

  const location = useLocation()
  const navigate = useNavigate()
  const { signOut } = useAuth()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!open) return

    function handleEscape(event) {
      if (event.key === 'Escape') setOpen(false)
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open])

  async function backToSelection() {
    await signOut()
    navigate('/', { replace: true })
  }

  async function logout() {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="gcm-layout" dir="rtl">
      <header className="gcm-mobile-bar">
        <button
          type="button"
          className="gcm-menu-button"
          onClick={() => setOpen(true)}
          aria-label="باز کردن منو"
          aria-expanded={open}
        >
          <Menu size={22} />
        </button>

        <div className="gcm-mobile-title">
          <img src="/icons/favicon-32.png" alt="" width="24" height="24" />
          <strong>Noteva</strong>
        </div>
      </header>

      {open && (
        <button
          type="button"
          className="gcm-scrim"
          onClick={() => setOpen(false)}
          aria-label="بستن منو"
        />
      )}

      <aside className={`gcm-sidebar ${open ? 'is-open' : ''}`}>
        <div className="gcm-brand">
          <div className="gcm-brand-icon">
            <img src="/icons/icon-192.png" alt="" width="46" height="46" />
          </div>

          <div className="gcm-brand-text">
            <strong>Noteva</strong>
            <span>Music Class Manager</span>
          </div>

          <button
            type="button"
            className="gcm-close-button"
            onClick={() => setOpen(false)}
            aria-label="بستن منو"
          >
            <X size={20} />
          </button>
        </div>

        <div className="gcm-nav-heading">
          <span />
          بخش‌های مدیریت
        </div>

        <nav className="gcm-nav">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `gcm-nav-link${isActive ? ' active' : ''}`
              }
            >
              <span className="gcm-nav-icon">
                <Icon size={19} strokeWidth={1.9} />
              </span>
              <span className="gcm-nav-label">{label}</span>
              <span className="gcm-active-indicator" />
            </NavLink>
          ))}
        </nav>

        <div className="gcm-sidebar-bottom">
          <button
            type="button"
            className="gcm-bottom-action"
            onClick={backToSelection}
          >
            <ArrowRight size={18} />
            <span>بازگشت به انتخاب پنل</span>
          </button>

          <button
            type="button"
            className="gcm-bottom-action gcm-logout"
            onClick={logout}
          >
            <LogOut size={18} />
            <span>خروج از حساب</span>
          </button>

          <div className="gcm-sidebar-footer">
            <span className="gcm-footer-dot" />
            مدیریت آموزشگاه موسیقی
          </div>
        </div>
      </aside>

      <main className="gcm-content">
        <Outlet />
      </main>
    </div>
  )
}