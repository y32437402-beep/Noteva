import DateObject from 'react-date-object'
import gregorian from 'react-date-object/calendars/gregorian'
import persian from 'react-date-object/calendars/persian'
import persianFa from 'react-date-object/locales/persian_fa'

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'

/** تبدیل ارقام فارسی/عربی به انگلیسی برای ورودی‌ها */
export const normalizeDigits = (value = '') =>
  String(value)
    .replace(/[۰-۹٠-٩]/g, (c) => {
      const p = PERSIAN_DIGITS.indexOf(c)
      return p >= 0 ? String(p) : String(ARABIC_DIGITS.indexOf(c))
    })
    .trim()

/** نمایش ارقام انگلیسی به صورت فارسی (شماره موبایل، شماره ترم و ...) */
export const faDigits = (value) =>
  String(value ?? '').replace(/\d/g, (d) => PERSIAN_DIGITS[d])

/** اعداد و شمارش‌ها با قالب فارسی */
export const toFa = (value) => Number(value ?? 0).toLocaleString('fa-IR')

export const formatToman = (value) => `${toFa(value)} تومان`

/** تاریخ شمسی */
export const formatDate = (iso) => {
  if (!iso) return '—'
  const date = new Date(`${iso}T00:00:00`)
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

/** امروز به صورت YYYY-MM-DD بر اساس ساعت محلی */
export const todayISO = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

/** مبلغ به عدد صحیح؛ اگر نامعتبر باشد NaN برمی‌گرداند */
export const toAmount = (value) => {
  const cleaned = normalizeDigits(value).replace(/[,٬\s]/g, '')
  if (cleaned === '') return NaN
  const n = Number(cleaned)
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : NaN
}

export const toInt = (value) => Number(normalizeDigits(value))

export const fullName = (s) => `${s.first_name} ${s.last_name}`

export const isValidPhone = (value) => /^09\d{9}$/.test(normalizeDigits(value))

/**
 * ISO میلادی (YYYY-MM-DD، همان چیزی که در Supabase ذخیره می‌شود)
 * → شیء تاریخ شمسی برای کامپوننت Date Picker
 */
export const isoToPicker = (iso) => {
  if (!iso) return null
  const [y, m, d] = String(iso).split('-').map(Number)
  if (!y || !m || !d) return null
  return new DateObject({ year: y, month: m, day: d, calendar: gregorian }).convert(persian, persianFa)
}

/**
 * خروجی Date Picker (شمسی) → ISO میلادی برای ذخیره در Supabase
 * از فیلدهای عددی استفاده می‌شود تا هیچ تبدیل محلی یا جابه‌جایی روز رخ ندهد.
 */
export const pickerToIso = (dateObj) => {
  if (!dateObj) return ''
  const g = dateObj.convert(gregorian)
  const pad = (n) => String(n).padStart(2, '0')
  return `${g.year}-${pad(g.month.number)}-${pad(g.day)}`
}
