import React from 'react';
export default function PaymentBadge({ payment }) {
  return payment?.status === 'paid' ? (
    <span className="badge badge-paid">تسویه‌شده</span>
  ) : (
    <span className="badge badge-unpaid">پرداخت‌نشده</span>
  )
}
