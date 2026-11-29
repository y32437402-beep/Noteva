import React from 'react';
import DatePicker from 'react-multi-date-picker'
import persian from 'react-date-object/calendars/persian'
import persianFa from 'react-date-object/locales/persian_fa'
import { isoToPicker, pickerToIso } from '../utils/format'

/**
 * فیلد انتخاب تاریخ شمسی (فارسی و RTL).
 * ورودی و خروجی این کامپوننت همیشه رشته ISO میلادی (YYYY-MM-DD) است.
 */
export default function DateField({ value, onChange, placeholder = 'انتخاب تاریخ', disabled = false }) {
  return (
    <DatePicker
      value={isoToPicker(value)}
      onChange={(dateObj) => onChange(pickerToIso(dateObj))}
      calendar={persian}
      locale={persianFa}
      format="D MMMM YYYY"
      inputClass="input"
      containerClassName="date-field"
      calendarPosition="bottom-right"
      placeholder={placeholder}
      disabled={disabled}
      portal
    />
  )
}
