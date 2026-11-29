import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BookOpen, CalendarDays, CalendarClock, CheckCircle2,
  CircleDollarSign, Clock3, GraduationCap, LogIn, LogOut, Music2,
  ShieldCheck, Wallet, FileText, ChevronDown, Sparkles
} from 'lucide-react'

const sessions = [
  { n: 1, date: '۱۴۰۵/۰۸/۰۲', title: 'آشنایی با ساز و وضعیت صحیح دست', done: true },
  { n: 2, date: '۱۴۰۵/۰۸/۰۹', title: 'تمرین ریتم‌های پایه و ضرب‌شماری', done: true },
  { n: 3, date: '۱۴۰۵/۰۸/۱۶', title: 'آکوردهای پایه و تعویض بین آن‌ها', done: true },
  { n: 4, date: '۱۴۰۵/۰۸/۲۳', title: 'تمرین قطعه و هماهنگی دست‌ها', done: false },
  { n: 5, date: 'در انتظار برگزاری', title: 'تمرین تکنیک و مرور درس‌ها', done: false },
  { n: 6, date: 'در انتظار برگزاری', title: 'ارزیابی پیشرفت ترم', done: false },
]
const fa = value => String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d])

export default function StudentPortalPreview() {
  const [expanded, setExpanded] = useState(true)
  const [tab, setTab] = useState('overview')
  const [showNotice, setShowNotice] = useState(true)
  return <main className="sp-preview" dir="rtl">
    <div className="sp-preview-banner">
      <div><Sparkles size={17}/><span>حالت پیش‌نمایش طراحی پنل هنرجو</span><b>اطلاعات کاملاً نمونه است</b></div>
      <Link to="/" className="sp-back"><ArrowRight size={16}/> بازگشت به خانه</Link>
    </div>
    <header className="sp-header">
      <Link to="/" className="sp-brand"><span className="sp-brand-icon"><Music2 size={22}/></span><span><strong>آکادمی موسیقی</strong><small>فضای اختصاصی هنرجویان</small></span></Link>
      <div className="sp-header-actions"><span className="sp-secure"><ShieldCheck size={16}/> فضای شخصی و امن</span><Link to="/login" className="sp-login"><LogIn size={16}/> ورود هنرجو</Link></div>
    </header>
    <section className="sp-welcome">
      <div><span className="sp-kicker">داشبورد هنرجو</span><h1>سلام، آرش عزیز! <span>🎸</span></h1><p>اینجا می‌تونی وضعیت کلاس‌ها، جلسات، شهریه و درخواست‌هات رو یک‌جا ببینی.</p></div>
      <div className="sp-welcome-art"><div className="sp-art-orbit"></div><Music2 size={52}/><span>YOUR MUSIC JOURNEY</span></div>
    </section>
    {showNotice && <div className="sp-demo-note"><Sparkles size={17}/><span>این صفحه فقط برای نمایش ظاهر پنل است؛ هیچ اطلاعاتی ذخیره یا به سرور ارسال نمی‌شود.</span><button onClick={()=>setShowNotice(false)} aria-label="بستن">×</button></div>}
    <section className="sp-metrics">
      <article className="sp-metric sp-metric-blue"><span className="sp-metric-icon"><GraduationCap/></span><small>کلاس‌های فعال</small><strong>{fa(2)} <em>کلاس</em></strong><span className="sp-metric-foot">گیتار کلاسیک و پاپ</span></article>
      <article className="sp-metric sp-metric-green"><span className="sp-metric-icon"><CheckCircle2/></span><small>جلسات برگزارشده</small><strong>{fa(8)} <em>از {fa(14)}</em></strong><span className="sp-metric-foot">حدود ۵۷٪ مسیر ترم</span></article>
      <article className="sp-metric sp-metric-amber"><span className="sp-metric-icon"><Wallet/></span><small>وضعیت شهریه</small><strong>تسویه <em>شده</em></strong><span className="sp-metric-foot">آخرین پرداخت: ۱۴۰۵/۰۸/۰۱</span></article>
      <article className="sp-metric sp-metric-violet"><span className="sp-metric-icon"><CalendarClock/></span><small>جلسه بعدی</small><strong>{fa(23)} <em>آبان</em></strong><span className="sp-metric-foot">شنبه · ساعت ۱۷:۰۰</span></article>
    </section>
    <nav className="sp-tabs">
      <button className={tab==='overview'?'active':''} onClick={()=>setTab('overview')}><BookOpen size={17}/> وضعیت آموزشی</button>
      <button className={tab==='payments'?'active':''} onClick={()=>setTab('payments')}><CircleDollarSign size={17}/> شهریه و پرداخت</button>
      <button className={tab==='requests'?'active':''} onClick={()=>setTab('requests')}><CalendarDays size={17}/> درخواست‌ها</button>
    </nav>
    {tab==='overview' && <section className="sp-main-grid">
      <article className="sp-card sp-course">
        <div className="sp-card-heading"><div><span className="sp-label">در حال یادگیری</span><h2>گیتار کلاسیک · ترم دوم</h2><p>مدرس: یاسین چمبری</p></div><span className="sp-status sp-status-live">در حال برگزاری</span></div>
        <div className="sp-progress-line"><div><span>پیشرفت ترم</span><strong>{fa(57)}٪</strong></div><span className="sp-progress"><i style={{width:'57%'}}/></span></div>
        <div className="sp-course-info"><span><BookOpen size={16}/> {fa(8)} جلسه برگزارشده</span><span><Clock3 size={16}/> {fa(6)} جلسه باقی‌مانده</span></div>
        <button className="sp-expand" onClick={()=>setExpanded(!expanded)}>برنامه جلسات و جزئیات آموزشی <ChevronDown size={17} className={expanded?'rotated':''}/></button>
        {expanded && <div className="sp-session-list">{sessions.map(s=><div className="sp-session" key={s.n}><span className={s.done?'sp-session-check done':'sp-session-check'}>{s.done?<CheckCircle2 size={17}/>:fa(s.n)}</span><div><strong>جلسه {fa(s.n)}</strong><small>{s.title}</small></div><time>{s.date}</time><b className={s.done?'done-text':'future-text'}>{s.done?'برگزار شده':'برنامه‌ریزی‌شده'}</b></div>)}</div>}
      </article>
      <aside className="sp-side">
        <article className="sp-card sp-next"><span className="sp-label">قرار بعدی</span><div className="sp-next-date"><strong>{fa(23)}</strong><span>آبان<br/>۱۴۰۵</span></div><h3>جلسه چهارم گیتار</h3><p><Clock3 size={15}/> شنبه، ساعت ۱۷:۰۰ تا ۱۸:۰۰</p><p><Music2 size={15}/> گیتار کلاسیک</p></article>
        <article className="sp-card sp-teacher"><span className="sp-teacher-avatar"><GraduationCap size={24}/></span><div><strong>یاسین چمبری</strong><small>مدرس موسیقی</small></div><p>برای هماهنگی جلسه یا پرسیدن سؤال آموزشی، درخواستت رو ثبت کن.</p><button onClick={()=>setTab('requests')}>ثبت درخواست <ArrowRight size={15}/></button></article>
      </aside>
    </section>}
    {tab==='payments' && <section className="sp-card sp-tab-panel"><div className="sp-card-heading"><div><span className="sp-label">گزارش مالی</span><h2>شهریه و پرداخت‌ها</h2></div><span className="sp-status sp-status-paid">تسویه‌شده</span></div><div className="sp-payment-summary"><span>شهریه ترم دوم</span><strong>۲,۴۰۰,۰۰۰ تومان</strong><small>پرداخت در تاریخ ۱۴۰۵/۰۸/۰۱ · کارت به کارت</small></div><div className="sp-demo-action"><Wallet/><div><strong>ارسال رسید یا اعلام پرداخت</strong><small>در نسخه اصلی می‌توانی رسید پرداخت را برای بررسی مدیر ارسال کنی.</small></div><span>در پیش‌نمایش غیرفعال</span></div></section>}
    {tab==='requests' && <section className="sp-card sp-tab-panel"><div className="sp-card-heading"><div><span className="sp-label">ارتباط با مدرس</span><h2>درخواست‌های من</h2></div></div><div className="sp-request-item"><span className="sp-request-icon"><CalendarDays/></span><div><strong>درخواست تغییر ساعت جلسه</strong><small>ثبت‌شده در ۱۴۰۵/۰۸/۱۰ · درخواست ساعت ۱۸</small></div><span className="sp-status sp-status-pending">در انتظار بررسی</span></div><div className="sp-demo-action"><FileText/><div><strong>ثبت درخواست جدید</strong><small>در نسخه اصلی درخواست جابه‌جایی یا هماهنگی برای مدیر ارسال می‌شود.</small></div><span>در پیش‌نمایش غیرفعال</span></div></section>}
    <footer className="sp-footer"><span>© آکادمی موسیقی · پنل اختصاصی هنرجویان</span><span><ShieldCheck size={14}/> اطلاعات هر هنرجو فقط برای حساب خودش نمایش داده می‌شود.</span></footer>
  </main>
}
