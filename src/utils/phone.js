const DIGITS = { '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' }

export function normalizeIranPhone(value) {
  let phone = String(value ?? '').replace(/[۰-۹٠-٩]/g, d => DIGITS[d]).replace(/[^\d+]/g, '')
  if (phone.startsWith('0098')) phone = `+${phone.slice(2)}`
  else if (phone.startsWith('98') && !phone.startsWith('+98')) phone = `+${phone}`
  else if (phone.startsWith('0')) phone = `+98${phone.slice(1)}`
  else if (/^9\d{9}$/.test(phone)) phone = `+98${phone}`
  if (/^\+989\d{9}$/.test(phone)) return phone
  return ''
}

export function isEmailIdentifier(value) {
  return String(value ?? '').trim().includes('@')
}
