import React from 'react';

import { Link } from 'react-router-dom'
import {
  House,
  Info,
  GraduationCap,
  Music2,
  ArrowLeft,
  BookOpen,
  Sparkles
} from 'lucide-react'
import './Home.css'

const roles = [
  {
    title: 'ورود استاد',
    subtitle: 'مدیریت و برنامه‌ریزی آموزشگاه',
    description: 'مدیریت هنرجویان، جلسات آموزشی، حضور و غیاب و شهریه‌ها',
    icon: GraduationCap,
    label: 'پنل مدیریت',
    path: '/login',
  },
  {
    title: 'ورود هنرجو',
    subtitle: 'همراهی با مسیر یادگیری موسیقی',
    description: 'مشاهده جلسات، سوابق آموزشی، وضعیت شهریه و درخواست‌ها',
    icon: Music2,
    label: 'پنل هنرجویی',
    path: '/login',
  },
]

export default function Home() {
  return (
    <main className="home-page" dir="rtl">
      <header className="home-navbar">
        <Link to="/" className="home-brand">
          <span className="home-brand-icon">
            <img src="/icons/favicon-32.png" alt="" width="26" height="26" />
          </span>
          <span>
            <strong>Noteva</strong>
            <small>Music Class Manager</small>
          </span>
        </Link>

        <nav className="home-nav">
          <Link to="/" className="home-nav-link active">
            <House size={17} />
            <span>خانه</span>
          </Link>

          <Link to="/about" className="home-nav-link">
            <Info size={17} />
            <span>درباره ما</span>
          </Link>
        </nav>
      </header>

      <section className="home-hero">
        <div className="home-eyebrow">
          <Sparkles size={15} />
          <span>آموزش، تمرین و پیشرفت</span>
        </div>

        <h1>
          به <span>Noteva</span>
          <br />
          خوش آمدید
        </h1>

        <p>
        
         ! برای ورود به فضای اختصاصی خود، یکی از گزینه‌های زیر را انتخاب کنید.
        </p>
      </section>

      <section className="home-role-section">
        <div className="home-section-heading">
          <h2>از کجا می‌خواهید وارد شوید؟</h2>
          <span>انتخاب فضای کاربری</span>
        </div>

        <div className="home-role-grid">
          {roles.map((role) => {
            const Icon = role.icon

            return (
              <Link
                to={role.path}
                className="role-card-link"
                key={role.title}
              >
                <div className="role-card-stack">
                  <div className="role-card">
                    <div className="role-card-inner">
                      <div className="role-card-top">
                        <span className="role-card-label">
                          {role.label}
                        </span>
                        <ArrowLeft size={18} />
                      </div>

                      <div className="role-card-art">
                        <div className="role-card-art-circle">
                          <Icon size={49} strokeWidth={1.5} />
                        </div>
                        <div className="role-card-decoration">
                          <Music2 size={19} />
                        </div>
                      </div>

                      <div className="role-card-content">
                        <h3>{role.title}</h3>
                        <h4>{role.subtitle}</h4>
                        <p>{role.description}</p>
                      </div>

                      <div className="role-card-action">
                        <span>ورود به حساب کاربری</span>
                        <ArrowLeft size={18} />
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

    

      <section className="home-bottom-note">
        <BookOpen size={19} />
        <span>
          برای آشنایی با امکانات سامانه و نحوه استفاده از آن،
          <Link to="/about"> راهنمای سامانه را مطالعه کنید.</Link>
        </span>
      </section>

      <footer className="home-footer">
        <span>مجموعه مدیریت کلاس</span>
        <span>فضایی برای آموزش و پیشرفت موسیقی</span>
      </footer>
    </main>
  )
}
