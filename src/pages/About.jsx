import React from 'react';

import { Link } from 'react-router-dom'
import {
  House,
  Info,
  Music2,
  GraduationCap,
  CalendarDays,
  ClipboardCheck,
  Wallet,
  FileImage,
  MessageSquareText,
  ShieldCheck,
  ArrowRight,
  BookOpen
} from 'lucide-react'
import './About.css'

const features = [
  {
    icon: CalendarDays,
    title: 'مدیریت جلسات آموزشی',
    text: 'مشاهده برنامه جلسات، تاریخ برگزاری و جزئیات هر جلسه.'
  },
  {
    icon: ClipboardCheck,
    title: 'حضور و غیاب',
    text: 'ثبت و مشاهده سوابق حضور هنرجو در جلسات آموزشی.'
  },
  {
    icon: Wallet,
    title: 'مدیریت شهریه',
    text: 'مشاهده وضعیت شهریه‌ها و پرداخت‌های ثبت‌شده.'
  },
  {
    icon: FileImage,
    title: 'ارسال رسید پرداخت',
    text: 'امکان ارسال رسید برای بررسی و تأیید توسط استاد.'
  },
  {
    icon: MessageSquareText,
    title: 'درخواست‌های هنرجو',
    text: 'ثبت درخواست تغییر زمان جلسه و پیگیری پاسخ استاد.'
  },
  {
    icon: ShieldCheck,
    title: 'حساب اختصاصی',
    text: 'اطلاعات هر هنرجو به‌صورت اختصاصی و محافظت‌شده نمایش داده می‌شود.'
  }
]

const steps = [
  'از صفحه اصلی گزینه ورود هنرجو را انتخاب کنید.',
  'ایمیل یا شماره موبایل و رمز عبوری را که از استاد دریافت کرده‌اید وارد کنید.',
  'در داشبورد، وضعیت آموزشی، ترم فعال و جلسات خود را مشاهده کنید.',
  'برای مشاهده جزئیات هر جلسه، روی همان جلسه کلیک کنید.',
  'وضعیت شهریه و پرداخت‌های خود را از بخش مربوطه پیگیری کنید.',
  'در صورت نیاز، درخواست خود را برای استاد ارسال کنید.'
]

export default function About() {
  return (
    <main className="about-page" dir="rtl">
      <header className="about-navbar">
        <Link to="/" className="about-brand">
          <span className="about-brand-icon">
            <Music2 size={22} />
          </span>
          <span>
            <strong>مجموعه مدیریت کلاس</strong>
            <small>آموزش و یادگیری موسیقی</small>
          </span>
        </Link>

        <nav className="about-nav">
          <Link to="/" className="about-nav-link">
            <House size={17} />
            خانه
          </Link>
          <Link to="/about" className="about-nav-link active">
            <Info size={17} />
            درباره ما
          </Link>
        </nav>
      </header>

      <section className="about-hero">
        <div className="about-hero-icon">
          <Music2 size={32} />
        </div>
        <span className="about-eyebrow">معرفی سامانه</span>
        <h1>درباره مجموعه مدیریت کلاس</h1>
        <p>
          فضایی برای مدیریت بهتر آموزش موسیقی، ارتباط منظم‌تر استاد و هنرجو
          و پیگیری مسیر یادگیری.
        </p>
        <p>در پایین صفحه ،نحوه استفاده هنرجو رو میتوانید ببینید !</p>
      </section>

      <section className="about-introduction">
        <div className="about-intro-icon">
          <BookOpen size={27} />
        </div>
        <div>
          <h2>هدف این سامانه چیست؟</h2>
          <p>
            این سامانه با هدف ساده‌تر کردن مدیریت کلاس‌های موسیقی طراحی شده است.
            استاد می‌تواند هنرجویان، ترم‌ها، جلسات آموزشی، حضور و غیاب و شهریه‌ها
            را مدیریت کند. هنرجویان نیز از طریق حساب اختصاصی خود به اطلاعات
            آموزشی و مالی‌شان دسترسی دارند.
          </p>
          <p>طراح این سایت : یاسین چمبری  </p>
        </div>
      </section>

      <section className="about-features-section">
        <div className="about-section-title">
          <h2>امکانات سامانه</h2>
          <p>ابزارهایی برای مدیریت و پیگیری بهتر کلاس‌های موسیقی</p>
        </div>

        <div className="about-features-grid">
          {features.map((feature) => {
            const Icon = feature.icon
            return (
              <article className="about-feature-card" key={feature.title}>
                <div className="about-feature-icon">
                  <Icon size={23} />
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            )
          })}
        </div>
      </section>

      <section className="about-guide">
        <div className="about-section-title">
          <h2>راهنمای استفاده هنرجویان</h2>
          <p>برای شروع کار با حساب هنرجویی، مراحل زیر را دنبال کنید.</p>
        </div>

        <div className="about-guide-list">
          {steps.map((step, index) => (
            <div className="about-guide-step" key={step}>
              <span className="about-step-number">{index + 1}</span>
              <p>{step}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="about-teacher-guide">
        <div className="about-teacher-icon">
          <GraduationCap size={27} />
        </div>
        <div>
          <h2>راهنمای استاد</h2>
          <p>
            استاد از طریق پنل مدیریت می‌تواند هنرجویان را ثبت کند، ترم و جلسات
            آموزشی تعریف کند، حضور و غیاب را ثبت کند، وضعیت شهریه‌ها را مدیریت
            کند و درخواست‌ها و رسیدهای ارسالی هنرجویان را بررسی کند.
          </p>
        </div>
      </section>

      <div className="about-back">
        <Link to="/">
          <ArrowRight size={18} />
          بازگشت به صفحه انتخاب پنل
        </Link>
      </div>

      <footer className="about-footer">
        مجموعه مدیریت کلاس
        <span>آموزش بهتر، مدیریت ساده‌تر</span>
      </footer>
    </main>
  )
}
