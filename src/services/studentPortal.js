
import { db } from './supabase'

// دریافت اطلاعات کامل هنرجو برای پنل هنرجویان
export async function fetchMyStudentData(studentId) {
  if (!studentId) {
    throw new Error('شناسه هنرجو معتبر نیست.')
  }

  const client = db()

  // اطلاعات هنرجو و تمام سوابق آموزشی
  const { data: student, error: studentError } = await client
    .from('students')
    .select(`
      id,
      first_name,
      last_name,
      phone,
      start_date,
      terms (
        *,
        class_enrollments (
          is_active,
          instruments (
            name
          ),
          teacher_name
        ),
        sessions (
          id,
          session_number,
          session_date,
          topic,
          held
        ),
        payments (
          id,
          amount,
          status,
          paid_at
        ),
        payment_transactions (
          id,
          amount,
          paid_on,
          method
        )
      )
    `)
    .eq('id', studentId)
    .single()

  if (studentError) throw studentError

  // دریافت درخواست‌های ارسالی هنرجو،
  // سوابق اعلام پرداخت و تنظیمات پرداخت
  const [
    { data: requests, error: requestError },
    { data: submissions, error: paymentError },
    { data: settings, error: settingsError },
  ] = await Promise.all([
    client
      .from('lesson_requests')
      .select('*')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(20),

    client
      .from('payment_submissions')
      .select(`
        id,
        term_id,
        amount,
        external_channel,
        note,
        status,
        rejection_reason,
        created_at,
        receipt_path
      `)
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(20),

    client
      .from('class_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle(),
  ])

  if (requestError) throw requestError
  if (paymentError) throw paymentError
  if (settingsError) throw settingsError

  return {
    student,
    requests: requests ?? [],
    submissions: submissions ?? [],
    settings,
  }
}


// ثبت درخواست هماهنگی جلسه توسط هنرجو
export async function createLessonRequest(values) {
  if (!values?.student_id) {
    throw new Error('اطلاعات هنرجو معتبر نیست.')
  }

  if (!values?.term_id) {
    throw new Error('ترم موردنظر انتخاب نشده است.')
  }

  if (!values?.message?.trim()) {
    throw new Error('لطفاً توضیحات درخواست را وارد کنید.')
  }

  const { error } = await db()
    .from('lesson_requests')
    .insert({
      ...values,
      status: 'pending',
    })

  if (error) throw error
}


// ثبت اعلام پرداخت شهریه همراه با رسید اختیاری
export async function submitPayment({
  studentId,
  term_id,
  termId,
  amount,
  file,
  external_channel,
  channel,
  note,
}) {
  if (!studentId) {
    throw new Error('شناسه هنرجو معتبر نیست.')
  }

  const selectedTermId = termId || term_id
  const selectedChannel = channel || external_channel || 'website'

  if (!selectedTermId) {
    throw new Error('ترم موردنظر را انتخاب کنید.')
  }

  const normalizedAmount = Number(
    String(amount).replace(/[^0-9]/g, '')
  )

  if (
    !Number.isSafeInteger(normalizedAmount) ||
    normalizedAmount <= 0
  ) {
    throw new Error('مبلغ پرداختی معتبر نیست.')
  }

  const client = db()

  let receiptPath = null

  // بررسی و بارگذاری رسید
  if (file) {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ]

    if (!allowedTypes.includes(file.type)) {
      throw new Error(
        'فقط تصویر JPG، PNG، WebP یا PDF مجاز است.'
      )
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error(
        'حجم فایل باید کمتر از ۵ مگابایت باشد.'
      )
    }

    const ext = file.name.split('.').pop().toLowerCase()

    receiptPath = `${studentId}/${crypto.randomUUID()}.${ext}`

    const { error: uploadError } = await client.storage
      .from('payment-receipts')
      .upload(receiptPath, file, {
        upsert: false,
        contentType: file.type,
      })

    if (uploadError) throw uploadError
  }

  // ثبت اطلاعات پرداخت برای بررسی مدیر
  const { error } = await client
    .from('payment_submissions')
    .insert({
      student_id: studentId,
      term_id: selectedTermId,
      amount: normalizedAmount,
      receipt_path: receiptPath,
      external_channel: selectedChannel,
      note: note || null,
      status: 'pending',
    })

  if (error) {
    // در صورت شکست ثبت اطلاعات، رسید بارگذاری‌شده پاک شود
    if (receiptPath) {
      await client.storage
        .from('payment-receipts')
        .remove([receiptPath])
    }

    throw error
  }
}


// دریافت لینک موقت مشاهده رسید پرداخت
export async function getReceiptUrl(path) {
  if (!path) {
    throw new Error('مسیر رسید پرداخت معتبر نیست.')
  }

  const { data, error } = await db()
    .storage
    .from('payment-receipts')
    .createSignedUrl(path, 60)

  if (error) throw error

  return data.signedUrl
}
