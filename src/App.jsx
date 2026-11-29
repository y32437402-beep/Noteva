import React from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { isSupabaseConfigured } from './services/supabase'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import Layout from './components/Layout'
import Loading from './components/Loading'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Students from './pages/Students'
import StudentDetails from './pages/StudentDetails'
import ClassDetails from './pages/ClassDetails'
import Terms from './pages/Terms'
import Payments from './pages/Payments'
import Backup from './pages/Backup'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'
import SetupRequired from './pages/SetupRequired'
import StudentPortal from './pages/StudentPortal'
import StudentPortalPreview from './pages/StudentPortalPreview'
import Requests from './pages/Requests'
import PaymentReview from './pages/PaymentReview'
import ManualPayment from './pages/ManualPayment'
import Home from './pages/Home'
import About from './pages/About'
import InstallPrompt from './components/InstallPrompt'

const ACCESS_MESSAGES = {
  inactive: {
    title: 'دسترسی غیرفعال است',
    text: 'این حساب به پنل مدیر یا هنرجوی فعال متصل نیست. با مدیر آموزشگاه تماس بگیرید.',
  },
  unlinked: {
    title: 'حساب به هنرجو متصل نیست',
    text: 'این حساب ورود به هیچ پرونده هنرجویی متصل نیست. با مدیر آموزشگاه تماس بگیرید.',
  },
  error: {
    title: 'خطا در بررسی حساب',
    text: 'وضعیت حساب شما در این لحظه بررسی نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.',
  },
}

function AccessMessage({ role }) {
  const { signOut } = useAuth()
  const message = ACCESS_MESSAGES[role] || ACCESS_MESSAGES.inactive
  return (
    <div className="login-page">
      <div className="login-card">
        <h2>{message.title}</h2>
        <p>{message.text}</p>
        <div className="head-actions" style={{ justifyContent: 'center', marginTop: '1rem' }}>
          {role === 'error' && (
            <button className="btn btn-ghost btn-sm" onClick={() => window.location.reload()}>تلاش دوباره</button>
          )}
          <button className="btn btn-primary btn-sm" onClick={() => signOut()}>خروج از حساب</button>
        </div>
      </div>
    </div>
  )
}

function RoleRedirect() {
  const { loading, session, role } = useAuth()
  if (loading) return <Loading />
  if (!session) return <Home />
  if (role === 'student') return <Navigate to="/student" replace />
  if (role === 'admin') return <Navigate to="/admin" replace />
  return <AccessMessage role={role} />
}
function RequireRole({ allowed, children }) {
  const { loading, session, role } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!allowed.includes(role)) return <RoleRedirect />
  return children
}
function AppRoutes() {
  return <Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/" element={<RoleRedirect />} />
    <Route path="/about" element={<About />} />
    <Route path="/student-preview" element={<StudentPortalPreview />} />
    <Route path="/student" element={<RequireRole allowed={['student']}><StudentPortal /></RequireRole>} />
    <Route element={<RequireRole allowed={['admin']}><Layout /></RequireRole>}>
      <Route path="/admin" element={<Dashboard />} />
      <Route path="/students" element={<Students />} />
      <Route path="/students/:id" element={<StudentDetails />} />
      <Route path="/students/:id/classes/:enrollmentId" element={<ClassDetails />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/payments" element={<Payments />} />
      <Route path="/payment-review" element={<PaymentReview />} />
      <Route path="/manual-payment" element={<ManualPayment />} />
      <Route path="/requests" element={<Requests />} />
      <Route path="/backup" element={<Backup />} />
      <Route path="/settings" element={<Settings />} />
    </Route>
    <Route path="*" element={<NotFound />} />
  </Routes>
}
export default function App() {
  if (!isSupabaseConfigured) return <SetupRequired />
  return <AuthProvider><ToastProvider><InstallPrompt /><AppRoutes /></ToastProvider></AuthProvider>
}
