import React from 'react';
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '../services/supabase'
import { isEmailIdentifier, normalizeIranPhone } from '../utils/phone'

const AuthContext = createContext(null)

/*
 * role values:
 *   'admin'      → registered admin
 *   'student'    → linked to an active student account
 *   'inactive'   → linked student account exists but is disabled
 *   'unlinked'   → signed in, but not an admin and not linked to any student
 *   'error'      → could not verify the role (database/network error)
 *   null         → not resolved yet / signed out
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [role, setRole] = useState(null)
  const [studentId, setStudentId] = useState(null)
  const [loading, setLoading] = useState(true)

  // Last user id whose role was successfully resolved. Used so that routine
  // token refreshes do not re-run the role lookup (which would unmount pages).
  const resolvedUserId = useRef(null)

  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    let alive = true
    let requestId = 0

    const resolve = async (next) => {
      const currentRequest = ++requestId

      if (!next?.user) {
        resolvedUserId.current = null
        setSession(null)
        setRole(null)
        setStudentId(null)
        setLoading(false)
        return
      }

      setSession(next)

      // Same user already verified (e.g. TOKEN_REFRESHED): keep the current role.
      if (resolvedUserId.current === next.user.id) {
        setLoading(false)
        return
      }

      setLoading(true)

      const [adminRes, studentRes] = await Promise.all([
        supabase.from('admin_users').select('user_id').eq('user_id', next.user.id).maybeSingle(),
        // students(status) is hidden by RLS when the profile is not active, so a missing
        // embedded row means the student profile is inactive.
        supabase.from('student_accounts').select('student_id,is_active,students(status)').eq('user_id', next.user.id).maybeSingle(),
      ])

      if (!alive || currentRequest !== requestId) return

      // A database error must never be confused with "not authorized".
      if (adminRes.error || studentRes.error) {
        console.error('Role lookup failed:', adminRes.error || studentRes.error)
        resolvedUserId.current = null
        setRole('error')
        setStudentId(null)
        setLoading(false)
        return
      }

      const admin = adminRes.data
      const student = studentRes.data

      if (admin) {
        setRole('admin')
        setStudentId(null)
      } else if (student?.is_active && student.students?.status === 'active') {
        setRole('student')
        setStudentId(student.student_id)
      } else if (student) {
        setRole('inactive')
        setStudentId(null)
      } else {
        setRole('unlinked')
        setStudentId(null)
      }

      resolvedUserId.current = next.user.id
      setLoading(false)
    }

    // Run the role lookup outside the auth event callback; awaiting Supabase
    // calls inside onAuthStateChange can deadlock the auth lock in supabase-js.
    const safeResolve = (next) => { setTimeout(() => { resolve(next).catch((err) => {
      console.error('Auth resolve failed:', err)
      if (alive) { setRole('error'); setLoading(false) }
    }) }, 0) }

    supabase.auth.getSession()
      .then(({ data }) => safeResolve(data.session))
      .catch(() => safeResolve(null))

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => { safeResolve(next) })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [])

  const value = {
    session, loading, role, studentId, user: session?.user ?? null,
    signIn: async (identifier, password) => {
      const value = String(identifier ?? '').trim()
      if (isEmailIdentifier(value)) {
        return supabase.auth.signInWithPassword({ email: value.toLowerCase(), password })
      }
      const phone = normalizeIranPhone(value)
      if (!phone) return { data: null, error: new Error('شماره موبایل معتبر نیست. شماره را به شکل ۰۹۱۲۳۴۵۶۷۸۹ وارد کنید.') }
      const { data, error } = await supabase.functions.invoke('manage-student-account', {
        body: { action: 'sign-in-by-phone', phone, password },
      })
      if (error) return { data: null, error }
      if (data?.error) return { data: null, error: new Error(data.error) }
      if (!data?.access_token || !data?.refresh_token) {
        return { data: null, error: new Error('پاسخ ورود با شماره معتبر نیست. تابع مدیریت حساب را بررسی کنید.') }
      }
      return supabase.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token })
    },
    signOut: () => supabase.auth.signOut(),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
