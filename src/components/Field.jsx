import React from 'react';
export default function Field({ label, error, hint, full = false, children }) {
  return (
    <label className={`field ${full ? 'full' : ''}`}>
      <span>{label}</span>
      {children}
      {hint && !error && <small className="meta">{hint}</small>}
      {error && <small className="field-error">{error}</small>}
    </label>
  )
}
