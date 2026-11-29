import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

function normalizeIranPhone(value: unknown): string {
  let phone = String(value ?? '').replace(/[۰-۹٠-٩]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(d) % 10)).replace(/[^\d+]/g, '')
  if (phone.startsWith('0098')) phone = `+${phone.slice(2)}`
  else if (phone.startsWith('98') && !phone.startsWith('+98')) phone = `+${phone}`
  else if (phone.startsWith('0')) phone = `+98${phone.slice(1)}`
  else if (/^9\d{9}$/.test(phone)) phone = `+98${phone}`
  return /^\+989\d{9}$/.test(phone) ? phone : ''
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
})

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  // Keep the project's existing custom secret name. Never expose this key to the browser.
  const serviceKey = Deno.env.get('SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return json({ error: 'Server configuration incomplete' }, 500)

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
  const publicAuth = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } })

  try {
    const body = await req.json()
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'درخواست نامعتبر است.' }, 400)

    // Public login action: phone is only an alternate lookup key. Password verification
    // still happens through Supabase Auth's normal email/password flow.
    if (body.action === 'sign-in-by-phone') {
      const phone = normalizeIranPhone(body.phone)
      const password = body.password
      if (!phone || typeof password !== 'string' || !password) {
        return json({ error: 'شماره موبایل یا رمز عبور صحیح نیست.' }, 400)
      }
      const { data: mapping, error: mappingError } = await admin
        .from('phone_login_accounts').select('user_id').eq('phone_number', phone).maybeSingle()
      if (mappingError || !mapping) return json({ error: 'شماره موبایل یا رمز عبور صحیح نیست.' }, 401)
      const { data: userData, error: userError } = await admin.auth.admin.getUserById(mapping.user_id)
      const email = userData?.user?.email
      if (userError || !email) return json({ error: 'شماره موبایل یا رمز عبور صحیح نیست.' }, 401)
      const { data: signedIn, error: signInError } = await publicAuth.auth.signInWithPassword({ email, password })
      if (signInError || !signedIn.session) return json({ error: 'شماره موبایل یا رمز عبور صحیح نیست.' }, 401)
      return json({
        access_token: signedIn.session.access_token,
        refresh_token: signedIn.session.refresh_token,
        token_type: signedIn.session.token_type,
        expires_in: signedIn.session.expires_in,
      })
    }

    // All account-management actions below require an authenticated registered admin.
    const authHeader = req.headers.get('Authorization') ?? ''
    if (!authHeader.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401)
    const caller = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data: { user }, error: userError } = await caller.auth.getUser()
    if (userError || !user) return json({ error: 'Unauthorized' }, 401)
    const { data: adminRow, error: adminError } = await admin
  .from('admin_users')
  .select('user_id')
  .eq('user_id', user.id)
  .maybeSingle()

if (adminError) {
  console.error('Admin lookup database error:', adminError)
  return json({
    error: 'Admin lookup failed',
    details: adminError.message,
  }, 500)
}

if (!adminRow) {
  console.error('Authenticated user is not registered as admin:', user.id)
  return json({ error: 'Forbidden' }, 403)
}
    if (body.action === 'create') {
      const studentId = body.studentId
      const password = body.password
      if (typeof studentId !== 'string' || !studentId || typeof password !== 'string' || password.length < 8) {
        return json({ error: 'شناسه هنرجو و رمز حداقل ۸ کاراکتری لازم است.' }, 400)
      }
      const { data: student, error: studentError } = await admin
        .from('students').select('id,phone').eq('id', studentId).maybeSingle()
      if (studentError || !student) return json({ error: 'هنرجو پیدا نشد.' }, 404)
      // The login phone entered in the form takes priority; fall back to the contact phone.
      const phone = normalizeIranPhone(body.phone || student.phone)
      if (!phone) return json({ error: 'شماره موبایل ورود معتبر نیست. نمونه: ۰۹۱۲۳۴۵۶۷۸۹' }, 400)
      const { data: existingAccount } = await admin.from('student_accounts').select('user_id').eq('student_id', studentId).maybeSingle()
      if (existingAccount) return json({ error: 'برای این هنرجو قبلاً حساب ساخته شده است.' }, 409)
      const syntheticEmail = `student-${studentId}@accounts.example.com`
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: syntheticEmail, email_confirm: true, password,
        user_metadata: { account_type: 'student', student_id: studentId },
      })
      if (createError || !created.user) return json({ error: createError?.message ?? 'ساخت حساب کاربری انجام نشد.' }, 400)
      const { error: linkError } = await admin.from('student_accounts').insert({
        user_id: created.user.id, student_id: studentId, is_active: true,
      })
      if (linkError) {
        await admin.auth.admin.deleteUser(created.user.id)
        return json({ error: linkError.message }, 400)
      }
      const { error: phoneError } = await admin.from('phone_login_accounts').insert({
        user_id: created.user.id, phone_number: phone,
      })
      if (phoneError) {
        await admin.from('student_accounts').delete().eq('user_id', created.user.id)
        await admin.auth.admin.deleteUser(created.user.id)
        return json({ error: phoneError.code === '23505' ? 'این شماره قبلاً به حساب دیگری متصل شده است.' : phoneError.message }, 400)
      }
      return json({ userId: created.user.id })
    }

    if (body.action === 'set-admin-phone' || body.action === 'set-student-phone') {
      let targetUserId = user.id
      if (body.action === 'set-student-phone') {
        const studentId = body.studentId
        if (typeof studentId !== 'string' || !studentId) return json({ error: 'شناسه هنرجو معتبر نیست.' }, 400)
        const { data: link, error: linkError } = await admin.from('student_accounts')
          .select('user_id').eq('student_id', studentId).maybeSingle()
        if (linkError || !link) return json({ error: 'حساب هنرجو پیدا نشد.' }, 404)
        targetUserId = link.user_id
      }
      let rawPhone = body.phone
      if (body.action === 'set-student-phone' && !rawPhone) {
        const { data: studentRow, error: studentRowError } = await admin
          .from('students').select('phone').eq('id', body.studentId).maybeSingle()
        if (studentRowError || !studentRow) return json({ error: 'هنرجو پیدا نشد.' }, 404)
        rawPhone = studentRow.phone
      }
      const phone = normalizeIranPhone(rawPhone)
      if (!phone) return json({ error: 'شماره موبایل معتبر نیست. نمونه: ۰۹۱۲۳۴۵۶۷۸۹' }, 400)

      // Older phone-only accounts may not have an email. Give those accounts a private
      // non-deliverable alias so password verification can use the standard email flow.
      const { data: targetData, error: targetError } = await admin.auth.admin.getUserById(targetUserId)
      if (targetError || !targetData.user) return json({ error: 'حساب کاربری پیدا نشد.' }, 404)
      if (!targetData.user.email && body.action === 'set-student-phone') {
        const alias = `student-${body.studentId}@accounts.example.com`
        const { error: aliasError } = await admin.auth.admin.updateUserById(targetUserId, {
          email: alias, email_confirm: true,
        })
        if (aliasError) return json({ error: aliasError.message }, 400)
      }

      const { error } = await admin.from('phone_login_accounts').upsert({
        user_id: targetUserId, phone_number: phone,
      }, { onConflict: 'user_id' })
      if (error) return json({ error: error.code === '23505' ? 'این شماره قبلاً به حساب دیگری متصل شده است.' : error.message }, 400)
      return json({ success: true, phone })
    }

    if (body.action === 'set-active') {
      const { studentId, active } = body
      if (typeof studentId !== 'string' || !studentId || typeof active !== 'boolean') return json({ error: 'شناسه هنرجو و وضعیت فعال/غیرفعال معتبر لازم است.' }, 400)
      const { data, error } = await admin.from('student_accounts').update({ is_active: active })
        .eq('student_id', studentId).select('user_id').maybeSingle()
      if (error) return json({ error: error.message }, 400)
      if (!data) return json({ error: 'برای این هنرجو حساب کاربری ثبت نشده است.' }, 404)
      return json({ success: true })
    }

    if (body.action === 'reset-password') {
      const { studentId, password } = body
      if (typeof studentId !== 'string' || !studentId || typeof password !== 'string' || password.length < 8) {
        return json({ error: 'شناسه هنرجو و رمز حداقل ۸ کاراکتری لازم است.' }, 400)
      }
      const { data: link, error: linkError } = await admin.from('student_accounts').select('user_id').eq('student_id', studentId).maybeSingle()
      if (linkError) return json({ error: linkError.message }, 400)
      if (!link) return json({ error: 'برای این هنرجو حساب کاربری ثبت نشده است.' }, 404)
      const { error } = await admin.auth.admin.updateUserById(link.user_id, { password })
      if (error) return json({ error: error.message }, 400)
      return json({ success: true })
    }

    // Called before a student is deleted, so the login account does not survive as an orphan
    // (which would keep the phone number locked and show a dead-end access message).
    if (body.action === 'delete-student-account') {
      const studentId = body.studentId
      if (typeof studentId !== 'string' || !studentId) return json({ error: 'شناسه هنرجو معتبر نیست.' }, 400)
      const { data: link, error: linkError } = await admin
        .from('student_accounts').select('user_id').eq('student_id', studentId).maybeSingle()
      if (linkError) return json({ error: linkError.message }, 400)
      if (!link) return json({ success: true, deleted: false })
      const { error } = await admin.auth.admin.deleteUser(link.user_id)
      if (error) return json({ error: error.message }, 400)
      return json({ success: true, deleted: true })
    }

    return json({ error: 'Unknown action' }, 400)
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Unexpected error' }, 500)
  }
})
