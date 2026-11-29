import React from 'react';

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Users, UserCheck, CalendarDays, Clock, ArrowLeft } from 'lucide-react'
import { fetchStudentsOverview } from '../services/students'
import { toPersianError } from '../services/supabase'
import { fullName, formatDate, toFa, todayISO } from '../utils/format'
import Loading from '../components/Loading'
import Notice from '../components/Notice'
import EmptyState from '../components/EmptyState'
import './Dashboard.css'

export default function Dashboard() {
  const [students, setStudents] = useState(null)
  const [error, setError] = useState('')
  const [currentTime, setCurrentTime] = useState(new Date())

  const load = useCallback(async () => {
    try {
      setStudents(await fetchStudentsOverview())
      setError('')
    } catch (e) {
      setError(toPersianError(e))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  if (error) return <Notice message={error} onRetry={load} />
  if (!students) return <Loading />

  const active = students.filter((s) => s.status === 'active').length
  const latest = students.slice(0, 5)

  const time = currentTime.toLocaleTimeString('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

  return (
    <div className="dashboard-page">
      <div className="dashboard-heading">
        <div>
          <span className="dashboard-eyebrow">پنل مدیریت آموزشگاه</span>
          <h1>داشبورد</h1>
          <p>نمای کلی وضعیت هنرجویان آموزشگاه</p>
        </div>

        <Link to="/students" className="dashboard-students-button">
          <Users size={18} />
          مدیریت هنرجویان
          <ArrowLeft size={16} />
        </Link>
      </div>

      <section className="dashboard-overview">
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-content">
            <span>کل هنرجویان</span>
            <strong>{toFa(students.length)}</strong>
            <small>تعداد کل پرونده‌های ثبت‌شده</small>
          </div>
          <div className="dashboard-stat-icon">
            <Users size={25} />
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="dashboard-stat-content">
            <span>هنرجویان فعال</span>
            <strong>{toFa(active)}</strong>
            <small>هنرجویان دارای وضعیت فعال</small>
          </div>
          <div className="dashboard-stat-icon">
            <UserCheck size={25} />
          </div>
        </div>

        <div className="dashboard-date-card">
          <div className="dashboard-date-top">
            <div className="dashboard-date-icon">
              <CalendarDays size={22} />
            </div>
            <span>تاریخ امروز</span>
          </div>

          <strong>{formatDate(todayISO())}</strong>

          <div className="dashboard-clock">
            <Clock size={16} />
            <span>{toFa(time)}</span>
          </div>
        </div>
      </section>

      <section className="dashboard-recent section">
        <div className="section-head">
          <div>
            <h2>آخرین هنرجویان</h2>
            <p className="meta">آخرین پرونده‌های ثبت‌شده در آموزشگاه</p>
          </div>
          <Link to="/students" className="dashboard-view-all">
            مشاهده همه
            <ArrowLeft size={15} />
          </Link>
        </div>

        {students.length === 0 ? (
          <EmptyState
            title="هنوز هنرجویی ثبت نشده است"
            text="برای شروع، اولین هنرجوی خود را اضافه کنید."
            action={
              <Link to="/students" className="btn btn-primary">
                افزودن هنرجو
              </Link>
            }
          />
        ) : (
          <div className="list">
            {latest.map((s) => (
              <Link
                key={s.id}
                to={`/students/${s.id}`}
                className="row dashboard-student-row"
              >
                <div className="row-main">
                  <strong>{fullName(s)}</strong>
                  <span className="meta">
                    تاریخ شروع: {formatDate(s.start_date)}
                  </span>
                </div>

                <span
                  className={`badge ${
                    s.status === 'active'
                      ? 'badge-active'
                      : 'badge-inactive'
                  }`}
                >
                  {s.status === 'active' ? 'فعال' : 'غیرفعال'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
