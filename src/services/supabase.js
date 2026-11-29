import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase = isSupabaseConfigured ? createClient(url, anonKey) : null

export function db() {
  if (!supabase) throw new Error('اتصال به پایگاه داده تنظیم نشده است.')
  return supabase
}

/** تبدیل خطاهای فنی به پیام فارسی و قابل فهم */
export function toPersianError(err) {
  const msg = err?.message ?? ''
  if (!navigator.onLine || /Failed to fetch|NetworkError|Load failed/i.test(msg)) {
    return 'اتصال اینترنت برقرار نیست. ذخیره انجام نشد؛ اتصال را بررسی کنید و دوباره تلاش کنید.'
  }
  if (/duplicate key|unique/i.test(msg)) {
    return 'این اطلاعات قبلاً ثبت شده است (مثلاً همین شماره ترم برای این هنرجو).'
  }
  if (/JWT|not authenticated|expired/i.test(msg)) {
    return 'نشست شما منقضی شده است. دوباره وارد شوید.'
  }
  if (/row-level security/i.test(msg)) {
    return 'دسترسی برای این عملیات مجاز نیست؛ سیاست‌های امنیتی دیتابیس را بررسی کنید.'
  }
  if (/lesson_requests|payment_submissions|student_accounts|class_settings|schema cache|PGRST205|42P01/i.test(msg)) {
    return 'جدول‌های پنل هنرجو هنوز در Supabase نصب نشده‌اند یا Schema Cache به‌روز نیست. فایل supabase/student-portal-migration.sql را پس از تهیه پشتیبان در SQL Editor اجرا کنید.'
  }
  if (/Edge Function|FunctionsFetchError|Failed to send a request/i.test(msg)) {
    return 'تابع مدیریت حساب هنرجو در Supabase در دسترس نیست. مطمئن شوید manage-student-account را Deploy کرده‌اید و Secret سمت سرور تنظیم شده است.'
  }
  return msg ? `خطا: ${msg}` : 'خطای نامشخص رخ داد.'
}
