import React from 'react';
export default function Notice({ message, onRetry }) {
  return (
    <div className="notice notice-error" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button className="btn btn-ghost btn-sm" onClick={onRetry}>
          تلاش دوباره
        </button>
      )}
    </div>
  )
}
