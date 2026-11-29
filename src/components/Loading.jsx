import React from 'react';
export default function Loading({ label = 'در حال بارگذاری...' }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
