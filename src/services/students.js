
import { db } from './supabase'
import { normalizeDigits } from '../utils/format'

function normalizeInstrumentName(value) {
  return String(value || '')
    .trim()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('fa')
}

function toPayload(values) {
  return {
    first_name: values.first_name.trim(),
    last_name: values.last_name.trim(),
    phone: normalizeDigits(values.phone),
    start_date: values.start_date,
    notes: values.notes?.trim() || null,
    status: values.status,
  }
}

async function resolveInstrument(client, rawName) {
  const name = String(rawName || '').trim()
  const normalized_name = normalizeInstrumentName(name)

  if (!name || !normalized_name) {
    throw new Error('نام ساز را وارد کنید.')
  }

  const { data: existing, error: findError } = await client
    .from('instruments')
    .select('id,name')
    .eq('normalized_name', normalized_name)
    .maybeSingle()

  if (findError) throw findError
  if (existing) return existing

  const { data, error } = await client
    .from('instruments')
    .insert({ name, normalized_name })
    .select('id,name')
    .single()

  if (error?.code === '23505') {
    const { data: raced, error: retryError } = await client
      .from('instruments')
      .select('id,name')
      .eq('normalized_name', normalized_name)
      .single()

    if (retryError) throw retryError
    return raced
  }

  if (error) throw error
  return data
}

async function saveEnrollments(client, studentId, classes = []) {
  for (const item of classes) {
    if (
      item.id &&
      item.is_legacy &&
      !String(item.instrument_name || '').trim() &&
      !String(item.teacher_name || '').trim()
    ) {
      continue
    }

    const instrument = await resolveInstrument(
      client,
      item.instrument_name
    )

    const teacher_name = String(item.teacher_name || '').trim()

    if (!teacher_name) {
      throw new Error('نام مدرس را برای همه کلاس‌ها وارد کنید.')
    }

    if (item.id) {
      const { error } = await client
        .from('class_enrollments')
        .update({
          instrument_id: instrument.id,
          teacher_name,
          is_legacy: false,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', item.id)
        .eq('student_id', studentId)

      if (error) throw error
    } else {
      const { error } = await client
        .from('class_enrollments')
        .insert({
          student_id: studentId,
          instrument_id: instrument.id,
          teacher_name,
          is_legacy: false,
          is_active: true,
        })

      if (error) throw error
    }
  }
}

const STUDENT_SELECT = `
  *,
  class_enrollments(
    id,
    student_id,
    instrument_id,
    teacher_name,
    is_legacy,
    is_active,
    created_at,
    instruments(id, name),
    terms(
      id,
      term_number,
      title,
      total_sessions,
      status,
      sessions(held),
      payments(status, amount)
    )
  )
`

export async function fetchStudentsOverview() {
  const { data, error } = await db()
    .from('students')
    .select(STUDENT_SELECT)
    .eq('class_enrollments.is_active', true)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function fetchStudent(id) {
  const { data, error } = await db()
    .from('students')
    .select(`
      *,
      class_enrollments(
        id,
        student_id,
        instrument_id,
        teacher_name,
        is_legacy,
        is_active,
        created_at,
        instruments(id, name),
        terms(*, sessions(*), payments(*))
      ),
      terms(*, sessions(*), payments(*))
    `)
    .eq('id', id)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function fetchEnrollment(enrollmentId) {
  const { data, error } = await db()
    .from('class_enrollments')
    .select(`
      *,
      instruments(id,name),
      students(*),
      terms(*, sessions(*), payments(*))
    `)
    .eq('id', enrollmentId)
    .maybeSingle()

  if (error) throw error
  return data
}

/**
 * جدا کردن کلاس از فهرست کلاس‌های فعال هنرجو
 * سوابق ترم، جلسات و پرداخت‌ها حذف نمی‌شوند.
 */
export async function detachEnrollment(enrollmentId, studentId) {
  const { data, error } = await db()
    .from('class_enrollments')
    .update({
      is_active: false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', enrollmentId)
    .eq('student_id', studentId)
    .select('id')
    .single()

  if (error) throw error
  return data
}

export async function createStudent(values) {
  const client = db()

  const { data, error } = await client
    .from('students')
    .insert(toPayload(values))
    .select()
    .single()

  if (error) throw error

  try {
    await saveEnrollments(client, data.id, values.classes || [])
  } catch (err) {
    await client.from('students').delete().eq('id', data.id)
    throw err
  }

  return data
}

export async function updateStudent(id, values) {
  const client = db()
  const removedIds = (values.removedEnrollmentIds || []).filter(Boolean)

  // Check history before changing anything, so a blocked deletion does not half-save the form.
  if (removedIds.length) {
    const { data: linked, error: linkedError } = await client
      .from('terms')
      .select('id')
      .in('enrollment_id', removedIds)
      .limit(1)
    if (linkedError) throw linkedError
    if (linked?.length) {
      throw new Error('این کلاس ترم یا سابقه آموزشی دارد و قابل حذف نیست. از دکمه «جدا کردن کلاس» در صفحه هنرجو استفاده کنید.')
    }
  }

  const { data, error } = await client
    .from('students')
    .update(toPayload(values))
    .eq('id', id)
    .select()
    .single()

  if (error) throw error

  await saveEnrollments(client, id, values.classes || [])

  if (removedIds.length) {
    const { error: deleteError } = await client
      .from('class_enrollments')
      .delete()
      .in('id', removedIds)
      .eq('student_id', id)
    if (deleteError) throw deleteError
  }

  return data
}

export async function deleteStudent(id) {
  const { error } = await db()
    .from('students')
    .delete()
    .eq('id', id)

  if (error) throw error
}

export async function fetchInstruments() {
  const { data, error } = await db()
    .from('instruments')
    .select('id,name')
    .order('name')

  if (error) throw error
  return data || []
}
